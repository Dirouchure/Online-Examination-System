const { GetCommand, QueryCommand } = require('@aws-sdk/lib-dynamodb');
const { docClient, TABLES } = require('../../lib/dynamoClient');
const { requireAuth } = require('../../lib/auth');
const { createPresignedDownloadUrl } = require('../../lib/s3Client');
const { ok, notFound, forbidden, handleError } = require('../../lib/response');

exports.handler = async (event) => {
  try {
    const user = requireAuth(event);
    const attemptId = event.pathParameters && event.pathParameters.attemptId;

    const attemptRes = await docClient.send(
      new GetCommand({
        TableName: TABLES.ATTEMPTS,
        Key: { attemptId },
      })
    );

    const attempt = attemptRes.Item;
    if (!attempt) return notFound('Result not found.');

    if (user.role === 'student' && attempt.studentId !== user.userId) {
      return forbidden('You can only view your own results.');
    }

    if (user.role === 'instructor') {
      const examRes = await docClient.send(
        new GetCommand({
          TableName: TABLES.EXAMS,
          Key: { examId: attempt.examId },
        })
      );
      if (!examRes.Item || examRes.Item.createdBy !== user.userId) {
        return forbidden('You can only view results for your own exams.');
      }
    }

    const qRes = await docClient.send(
      new QueryCommand({
        TableName: TABLES.QUESTIONS,
        KeyConditionExpression: 'examId = :examId',
        ExpressionAttributeValues: { ':examId': attempt.examId },
      })
    );

    const questions = qRes.Items || [];
    const answers = attempt.answers || {};
    const breakdown = questions.map((q) => {
      const selected = answers[q.questionId];
      const selectedOptionIndex =
        selected === undefined || selected === null ? null : Number(selected);
      return {
        questionId: q.questionId,
        prompt: q.prompt,
        options: q.options,
        points: q.points ?? 1,
        selectedOptionIndex,
        correctOptionIndex: q.correctOptionIndex,
        isCorrect: selectedOptionIndex === q.correctOptionIndex,
      };
    });

    const [reportUrl, attachmentUrl] = await Promise.all([
      attempt.reportS3Key ? createPresignedDownloadUrl(attempt.reportS3Key) : null,
      attempt.attachmentS3Key ? createPresignedDownloadUrl(attempt.attachmentS3Key) : null,
    ]);

    return ok({
      result: {
        ...attempt,
        breakdown,
        reportUrl,
        attachmentUrl,
      },
    });
  } catch (err) {
    return handleError(err);
  }
};
