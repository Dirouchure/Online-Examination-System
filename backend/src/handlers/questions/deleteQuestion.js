const { GetCommand, DeleteCommand, UpdateCommand } = require('@aws-sdk/lib-dynamodb');
const { docClient, TABLES } = require('../../lib/dynamoClient');
const { requireAuth } = require('../../lib/auth');
const { deleteObject } = require('../../lib/s3Client');
const { ok, notFound, forbidden, handleError } = require('../../lib/response');

exports.handler = async (event) => {
  try {
    const user = requireAuth(event, ['instructor', 'admin']);
    const examId = event.pathParameters && event.pathParameters.examId;
    const questionId = event.pathParameters && event.pathParameters.questionId;

    const examRes = await docClient.send(
      new GetCommand({
        TableName: TABLES.EXAMS,
        Key: { examId },
      })
    );
    const exam = examRes.Item;
    if (!exam) return notFound('Exam not found.');
    if (user.role !== 'admin' && exam.createdBy !== user.userId) {
      return forbidden('You can only delete questions from your own exams.');
    }

    const qRes = await docClient.send(
      new GetCommand({
        TableName: TABLES.QUESTIONS,
        Key: { examId, questionId },
      })
    );
    const question = qRes.Item;
    if (!question) return notFound('Question not found.');

    if (question.imageS3Key) {
      await deleteObject(question.imageS3Key).catch(() => null);
    }

    await docClient.send(
      new DeleteCommand({
        TableName: TABLES.QUESTIONS,
        Key: { examId, questionId },
      })
    );

    await docClient.send(
      new UpdateCommand({
        TableName: TABLES.EXAMS,
        Key: { examId },
        UpdateExpression: 'SET questionCount = if_not_exists(questionCount, :one) - :one',
        ConditionExpression: 'questionCount >= :one',
        ExpressionAttributeValues: { ':one': 1 },
      })
    ).catch(() => null);

    return ok({ deletedQuestionId: questionId, examId });
  } catch (err) {
    return handleError(err);
  }
};
