const { GetCommand, PutCommand, UpdateCommand } = require('@aws-sdk/lib-dynamodb');
const { v4: uuidv4 } = require('uuid');
const { docClient, TABLES } = require('../../lib/dynamoClient');
const { requireAuth } = require('../../lib/auth');
const { created, badRequest, notFound, forbidden, handleError, parseBody } = require('../../lib/response');

exports.handler = async (event) => {
  try {
    const user = requireAuth(event, ['instructor', 'admin']);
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
    if (user.role !== 'admin' && exam.createdBy !== user.userId) {
      return forbidden('You can only add questions to your own exams.');
    }

    const prompt = String(body.prompt || '').trim();
    const options = Array.isArray(body.options)
      ? body.options.map((opt) => String(opt).trim()).filter(Boolean)
      : [];
    const correctOptionIndex = Number(body.correctOptionIndex);
    const points = body.points !== undefined ? Number(body.points) : 1;
    const imageS3Key = body.imageS3Key ? String(body.imageS3Key).trim() : undefined;

    if (!prompt || options.length < 2) {
      return badRequest('Question prompt and at least 2 non-empty options are required.');
    }
    if (
      !Number.isInteger(correctOptionIndex) ||
      correctOptionIndex < 0 ||
      correctOptionIndex >= options.length
    ) {
      return badRequest('correctOptionIndex must match one of the options.');
    }
    if (!Number.isFinite(points) || points <= 0) {
      return badRequest('points must be a positive number.');
    }

    const question = {
      examId,
      questionId: uuidv4(),
      prompt,
      options,
      correctOptionIndex,
      points,
      imageS3Key,
      createdAt: new Date().toISOString(),
    };

    await docClient.send(
      new PutCommand({
        TableName: TABLES.QUESTIONS,
        Item: question,
      })
    );

    await docClient.send(
      new UpdateCommand({
        TableName: TABLES.EXAMS,
        Key: { examId },
        UpdateExpression: 'SET questionCount = if_not_exists(questionCount, :zero) + :one',
        ExpressionAttributeValues: {
          ':zero': 0,
          ':one': 1,
        },
      })
    );

    return created({ question });
  } catch (err) {
    return handleError(err);
  }
};
