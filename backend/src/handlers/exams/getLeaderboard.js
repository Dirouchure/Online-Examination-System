const { GetCommand, QueryCommand } = require('@aws-sdk/lib-dynamodb');
const { docClient, TABLES } = require('../../lib/dynamoClient');
const { requireAuth } = require('../../lib/auth');
const { ok, notFound, forbidden, handleError } = require('../../lib/response');

exports.handler = async (event) => {
  try {
    const user = requireAuth(event);
    const examId = event.pathParameters && event.pathParameters.examId;
    const limit = Math.min(Number(event.queryStringParameters?.limit || 20), 100);

    const examRes = await docClient.send(
      new GetCommand({
        TableName: TABLES.EXAMS,
        Key: { examId },
      })
    );
    const exam = examRes.Item;
    if (!exam) return notFound('Exam not found.');

    if (user.role === 'student' && exam.status !== 'published') {
      return forbidden('Leaderboard is not available for unpublished exams.');
    }

    const attemptsRes = await docClient.send(
      new QueryCommand({
        TableName: TABLES.ATTEMPTS,
        IndexName: 'ExamIndex',
        KeyConditionExpression: 'examId = :examId',
        ExpressionAttributeValues: { ':examId': examId },
      })
    );

    const submitted = (attemptsRes.Items || [])
      .filter((a) => a.status === 'submitted')
      .map((a) => {
        const durationSeconds =
          a.startedAt && a.submittedAt
            ? Math.max(0, Math.round((new Date(a.submittedAt) - new Date(a.startedAt)) / 1000))
            : 0;
        return {
          attemptId: a.attemptId,
          studentName: a.studentName,
          percentage: Number(a.percentage || 0),
          earnedPoints: Number(a.earnedPoints ?? a.score ?? 0),
          maxPoints: Number(a.maxPoints ?? a.totalQuestions ?? 0),
          passed: Boolean(a.passed),
          durationSeconds,
          submittedAt: a.submittedAt,
        };
      })
      .sort((a, b) => {
        if (b.percentage !== a.percentage) return b.percentage - a.percentage;
        if (b.earnedPoints !== a.earnedPoints) return b.earnedPoints - a.earnedPoints;
        return a.durationSeconds - b.durationSeconds;
      })
      .slice(0, limit)
      .map((entry, idx) => ({
        rank: idx + 1,
        ...entry,
      }));

    return ok({
      examId,
      examTitle: exam.title,
      leaderboard: submitted,
    });
  } catch (err) {
    return handleError(err);
  }
};
