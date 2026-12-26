const { GetCommand, QueryCommand, UpdateCommand } = require('@aws-sdk/lib-dynamodb');
const { docClient, TABLES } = require('../../lib/dynamoClient');
const { requireAuth } = require('../../lib/auth');
const { putJsonObject, createPresignedDownloadUrl } = require('../../lib/s3Client');
const { logAuditEvent } = require('../../lib/auditLogger');
const { ok, notFound, forbidden, conflict, handleError, parseBody } = require('../../lib/response');

exports.handler = async (event) => {
  try {
    const user = requireAuth(event, 'student');
    const attemptId = event.pathParameters && event.pathParameters.attemptId;
    const body = parseBody(event);

    const attemptRes = await docClient.send(
      new GetCommand({
        TableName: TABLES.ATTEMPTS,
        Key: { attemptId },
      })
    );

    const attempt = attemptRes.Item;
    if (!attempt) {
      return notFound('Exam attempt not found.');
    }
    if (attempt.studentId !== user.userId) {
      return forbidden('You cannot submit another student attempt.');
    }
    if (attempt.status === 'submitted') {
      return conflict('This exam attempt has already been submitted.');
    }

    const [examRes, qRes] = await Promise.all([
      docClient.send(
        new GetCommand({
          TableName: TABLES.EXAMS,
          Key: { examId: attempt.examId },
        })
      ),
      docClient.send(
        new QueryCommand({
          TableName: TABLES.QUESTIONS,
          KeyConditionExpression: 'examId = :examId',
          ExpressionAttributeValues: { ':examId': attempt.examId },
        })
      ),
    ]);

    const exam = examRes.Item || {};
    const questions = qRes.Items || [];
    const answers = body.answers && typeof body.answers === 'object' ? body.answers : {};
    const attachmentS3Key = body.attachmentS3Key ? String(body.attachmentS3Key).trim() : null;
    const tabSwitchCount = Math.max(
      Number(attempt.tabSwitchCount || 0),
      Number(body.tabSwitchCount || 0)
    );

    let score = 0;
    let earnedPoints = 0;
    let maxPoints = 0;

    const breakdown = questions.map((q) => {
      const qPoints = Number(q.points ?? 1);
      maxPoints += qPoints;
      const selected = answers[q.questionId];
      const selectedIndex =
        selected === undefined || selected === null ? null : Number(selected);
      const isCorrect = selectedIndex === q.correctOptionIndex;
      if (isCorrect) {
        score += 1;
        earnedPoints += qPoints;
      }

      return {
        questionId: q.questionId,
        prompt: q.prompt,
        options: q.options,
        points: qPoints,
        selectedOptionIndex: selectedIndex,
        correctOptionIndex: q.correctOptionIndex,
        isCorrect,
      };
    });

    const totalQuestions = questions.length;
    const percentage = maxPoints > 0 ? Math.round((earnedPoints / maxPoints) * 100) : 0;
    const passingScore = Number(exam.passingScore ?? 50);
    const passed = percentage >= passingScore;
    const submittedAt = new Date().toISOString();
    const timedOut = Date.now() > new Date(attempt.expiresAt).getTime() + 60 * 1000;

    const reportKey = `reports/${attemptId}.json`;
    const reportPayload = {
      attemptId,
      examId: attempt.examId,
      examTitle: attempt.examTitle,
      studentId: attempt.studentId,
      studentName: attempt.studentName,
      studentEmail: attempt.studentEmail,
      score,
      totalQuestions,
      earnedPoints,
      maxPoints,
      percentage,
      passingScore,
      passed,
      timedOut,
      tabSwitchCount,
      attachmentS3Key,
      startedAt: attempt.startedAt,
      submittedAt,
      breakdown,
    };

    await putJsonObject(reportKey, reportPayload);

    await docClient.send(
      new UpdateCommand({
        TableName: TABLES.ATTEMPTS,
        Key: { attemptId },
        UpdateExpression:
          'SET #status = :submitted, answers = :answers, score = :score, totalQuestions = :total, earnedPoints = :earnedPts, maxPoints = :maxPts, percentage = :pct, passed = :passed, timedOut = :timedOut, tabSwitchCount = :tabs, reportS3Key = :reportKey, attachmentS3Key = :attKey, submittedAt = :submittedAt',
        ExpressionAttributeNames: { '#status': 'status' },
        ExpressionAttributeValues: {
          ':submitted': 'submitted',
          ':answers': answers,
          ':score': score,
          ':total': totalQuestions,
          ':earnedPts': earnedPoints,
          ':maxPts': maxPoints,
          ':pct': percentage,
          ':passed': passed,
          ':timedOut': timedOut,
          ':tabs': tabSwitchCount,
          ':reportKey': reportKey,
          ':attKey': attachmentS3Key,
          ':submittedAt': submittedAt,
        },
      })
    );

    const reportUrl = await createPresignedDownloadUrl(reportKey);

    await logAuditEvent({
      entityId: attempt.examId,
      action: tabSwitchCount > 0 ? 'ATTEMPT_SUBMITTED_WITH_PROCTOR_FLAG' : 'ATTEMPT_SUBMITTED',
      actorId: user.userId,
      actorRole: user.role,
      details: {
        attemptId,
        percentage,
        passed,
        tabSwitchCount,
        timedOut,
      },
    });

    return ok({
      result: {
        ...reportPayload,
        status: 'submitted',
        reportS3Key: reportKey,
        reportUrl,
      },
    });
  } catch (err) {
    return handleError(err);
  }
};
