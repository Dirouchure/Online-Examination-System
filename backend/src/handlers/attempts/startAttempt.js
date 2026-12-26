const { GetCommand, PutCommand, QueryCommand, ScanCommand } = require('@aws-sdk/lib-dynamodb');
const { v4: uuidv4 } = require('uuid');
const { docClient, TABLES } = require('../../lib/dynamoClient');
const { requireAuth } = require('../../lib/auth');
const { createPresignedDownloadUrl } = require('../../lib/s3Client');
const { logAuditEvent } = require('../../lib/auditLogger');
const {
  ok,
  created,
  badRequest,
  notFound,
  forbidden,
  conflict,
  handleError,
  parseBody,
} = require('../../lib/response');

exports.handler = async (event) => {
  try {
    const user = requireAuth(event, 'student');
    const examId = event.pathParameters && event.pathParameters.examId;
    const body = parseBody(event);

    const examRes = await docClient.send(
      new GetCommand({
        TableName: TABLES.EXAMS,
        Key: { examId },
      })
    );

    const exam = examRes.Item;
    if (!exam) {
      return notFound('Exam not found.');
    }
    if (exam.status !== 'published') {
      return forbidden('This exam is not open for students.');
    }

    const [qRes, attemptsRes] = await Promise.all([
      docClient.send(
        new QueryCommand({
          TableName: TABLES.QUESTIONS,
          KeyConditionExpression: 'examId = :examId',
          ExpressionAttributeValues: { ':examId': examId },
        })
      ),
      (async () => {
        try {
          return await docClient.send(
            new QueryCommand({
              TableName: TABLES.ATTEMPTS,
              IndexName: 'StudentIndex',
              KeyConditionExpression: 'studentId = :sid',
              ExpressionAttributeValues: { ':sid': user.userId },
            })
          );
        } catch (err) {
          console.warn(
            'StudentIndex unavailable; falling back to attempts scan:',
            err.message
          );
          return await docClient.send(
            new ScanCommand({ TableName: TABLES.ATTEMPTS })
          );
        }
      })(),
    ]);

    const rawQuestions = qRes.Items || [];
    if (rawQuestions.length === 0) {
      return badRequest('This exam has no questions yet.');
    }

    const questions = await Promise.all(
      rawQuestions.map(async (q) => ({
        examId: q.examId,
        questionId: q.questionId,
        prompt: q.prompt,
        options: q.options,
        points: q.points ?? 1,
        imageUrl: q.imageS3Key ? await createPresignedDownloadUrl(q.imageS3Key) : null,
      }))
    );

    const studentExamAttempts = (attemptsRes.Items || []).filter(
      (attempt) => attempt.examId === examId && attempt.studentId === user.userId
    );
    const activeAttempt = studentExamAttempts.find(
      (a) => a.status === 'in_progress' && new Date(a.expiresAt).getTime() > Date.now()
    );

    if (activeAttempt) {
      return ok({
        resumed: true,
        attempt: activeAttempt,
        exam,
        questions,
      });
    }

    const maxAttempts = Number(exam.maxAttempts || 0);
    if (maxAttempts > 0 && studentExamAttempts.length >= maxAttempts) {
      return conflict(`Maximum attempts (${maxAttempts}) reached for this exam.`);
    }

    if (exam.accessCode) {
      const providedCode = String(body.accessCode || '').trim();
      if (providedCode !== exam.accessCode) {
        return forbidden('Invalid or missing exam access code.');
      }
    }

    const startedAt = new Date().toISOString();
    const expiresAt = new Date(Date.now() + exam.durationMinutes * 60 * 1000).toISOString();

    const attempt = {
      attemptId: uuidv4(),
      examId: exam.examId,
      examTitle: exam.title,
      studentId: user.userId,
      studentName: user.name,
      studentEmail: user.email,
      status: 'in_progress',
      answers: {},
      tabSwitchCount: 0,
      startedAt,
      expiresAt,
      totalQuestions: rawQuestions.length,
    };

    await docClient.send(
      new PutCommand({
        TableName: TABLES.ATTEMPTS,
        Item: attempt,
      })
    );

    await logAuditEvent({
      entityId: exam.examId,
      action: 'ATTEMPT_STARTED',
      actorId: user.userId,
      actorRole: user.role,
      details: { attemptId: attempt.attemptId },
    });

    return created({
      resumed: false,
      attempt,
      exam,
      questions,
    });
  } catch (err) {
    return handleError(err);
  }
};
