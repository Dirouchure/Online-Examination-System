const { GetCommand, QueryCommand } = require('@aws-sdk/lib-dynamodb');
const { docClient, TABLES } = require('../../lib/dynamoClient');
const { requireAuth } = require('../../lib/auth');
const { createPresignedDownloadUrl } = require('../../lib/s3Client');
const { ok, notFound, forbidden, handleError } = require('../../lib/response');

exports.handler = async (event) => {
  try {
    const user = requireAuth(event);
    const examId = event.pathParameters && event.pathParameters.examId;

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

    if (user.role === 'student' && exam.status !== 'published') {
      return forbidden('This exam is not published yet.');
    }

    const qRes = await docClient.send(
      new QueryCommand({
        TableName: TABLES.QUESTIONS,
        KeyConditionExpression: 'examId = :examId',
        ExpressionAttributeValues: { ':examId': examId },
      })
    );

    const isManager =
      user.role === 'admin' || (user.role === 'instructor' && exam.createdBy === user.userId);

    const questions = await Promise.all(
      (qRes.Items || []).map(async (q) => {
        const sanitized = {
          examId: q.examId,
          questionId: q.questionId,
          prompt: q.prompt,
          options: q.options,
          points: q.points ?? 1,
          imageS3Key: q.imageS3Key || null,
          imageUrl: q.imageS3Key ? await createPresignedDownloadUrl(q.imageS3Key) : null,
        };
        if (isManager) {
          sanitized.correctOptionIndex = q.correctOptionIndex;
        }
        return sanitized;
      })
    );

    const safeExam = {
      ...exam,
      requiresAccessCode: Boolean(exam.accessCode),
    };
    if (!isManager) {
      delete safeExam.accessCode;
    }

    return ok({ exam: safeExam, questions });
  } catch (err) {
    return handleError(err);
  }
};
