const { GetCommand, QueryCommand } = require('@aws-sdk/lib-dynamodb');
const { docClient, TABLES } = require('../../lib/dynamoClient');
const { requireAuth } = require('../../lib/auth');
const { ok, notFound, forbidden, handleError } = require('../../lib/response');

exports.handler = async (event) => {
  try {
    const user = requireAuth(event, ['instructor', 'admin']);
    const examId = event.pathParameters && event.pathParameters.examId;

    const examRes = await docClient.send(
      new GetCommand({
        TableName: TABLES.EXAMS,
        Key: { examId },
      })
    );
    const exam = examRes.Item;
    if (!exam) return notFound('Exam not found.');
    if (user.role !== 'admin' && exam.createdBy !== user.userId) {
      return forbidden('You can only view analytics for your own exams.');
    }

    const [questionsRes, attemptsRes] = await Promise.all([
      docClient.send(
        new QueryCommand({
          TableName: TABLES.QUESTIONS,
          KeyConditionExpression: 'examId = :examId',
          ExpressionAttributeValues: { ':examId': examId },
        })
      ),
      docClient.send(
        new QueryCommand({
          TableName: TABLES.ATTEMPTS,
          IndexName: 'ExamIndex',
          KeyConditionExpression: 'examId = :examId',
          ExpressionAttributeValues: { ':examId': examId },
        })
      ),
    ]);

    const questions = questionsRes.Items || [];
    const attempts = attemptsRes.Items || [];
    const submitted = attempts.filter((a) => a.status === 'submitted');

    const percentages = submitted.map((a) => Number(a.percentage || 0));
    const passedCount = submitted.filter((a) => Boolean(a.passed)).length;

    const averagePercentage =
      submitted.length > 0
        ? Math.round(percentages.reduce((sum, val) => sum + val, 0) / submitted.length)
        : 0;
    const highestPercentage = submitted.length > 0 ? Math.max(...percentages) : 0;
    const lowestPercentage = submitted.length > 0 ? Math.min(...percentages) : 0;
    const passRate =
      submitted.length > 0 ? Math.round((passedCount / submitted.length) * 100) : 0;

    const questionStats = questions.map((q) => {
      let correctCount = 0;
      submitted.forEach((a) => {
        const selected = a.answers ? a.answers[q.questionId] : undefined;
        if (selected !== undefined && selected !== null && Number(selected) === q.correctOptionIndex) {
          correctCount += 1;
        }
      });
      return {
        questionId: q.questionId,
        prompt: q.prompt,
        correctCount,
        totalSubmissions: submitted.length,
        accuracyPercentage:
          submitted.length > 0 ? Math.round((correctCount / submitted.length) * 100) : 0,
      };
    });

    return ok({
      analytics: {
        examId: exam.examId,
        title: exam.title,
        totalAttempts: attempts.length,
        submittedCount: submitted.length,
        inProgressCount: attempts.length - submitted.length,
        passedCount,
        passRate,
        averagePercentage,
        highestPercentage,
        lowestPercentage,
        questionStats,
      },
    });
  } catch (err) {
    return handleError(err);
  }
};
