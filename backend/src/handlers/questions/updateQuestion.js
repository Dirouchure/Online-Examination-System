const { GetCommand, UpdateCommand } = require('@aws-sdk/lib-dynamodb');
const { docClient, TABLES } = require('../../lib/dynamoClient');
const { requireAuth } = require('../../lib/auth');
const { deleteObject } = require('../../lib/s3Client');
const { ok, badRequest, notFound, forbidden, handleError, parseBody } = require('../../lib/response');

exports.handler = async (event) => {
  try {
    const user = requireAuth(event, ['instructor', 'admin']);
    const examId = event.pathParameters && event.pathParameters.examId;
    const questionId = event.pathParameters && event.pathParameters.questionId;
    const body = parseBody(event);

    const examRes = await docClient.send(
      new GetCommand({
        TableName: TABLES.EXAMS,
        Key: { examId },
      })
    );
    const exam = examRes.Item;
    if (!exam) return notFound('Exam not found.');
    if (user.role !== 'admin' && exam.createdBy !== user.userId) {
      return forbidden('You can only edit questions in your own exams.');
    }

    const qRes = await docClient.send(
      new GetCommand({
        TableName: TABLES.QUESTIONS,
        Key: { examId, questionId },
      })
    );
    const existing = qRes.Item;
    if (!existing) return notFound('Question not found.');

    const prompt = body.prompt !== undefined ? String(body.prompt).trim() : existing.prompt;
    const options =
      body.options !== undefined
        ? (Array.isArray(body.options) ? body.options.map((o) => String(o).trim()).filter(Boolean) : [])
        : existing.options;
    const correctOptionIndex =
      body.correctOptionIndex !== undefined
        ? Number(body.correctOptionIndex)
        : existing.correctOptionIndex;
    const points = body.points !== undefined ? Number(body.points) : (existing.points ?? 1);
    const imageS3Key =
      body.imageS3Key !== undefined
        ? body.imageS3Key
          ? String(body.imageS3Key).trim()
          : null
        : existing.imageS3Key;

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

    if (existing.imageS3Key && body.imageS3Key !== undefined && existing.imageS3Key !== imageS3Key) {
      await deleteObject(existing.imageS3Key).catch(() => null);
    }

    const updateRes = await docClient.send(
      new UpdateCommand({
        TableName: TABLES.QUESTIONS,
        Key: { examId, questionId },
        UpdateExpression:
          'SET prompt = :prompt, options = :options, correctOptionIndex = :correct, points = :points, imageS3Key = :img, updatedAt = :updatedAt',
        ExpressionAttributeValues: {
          ':prompt': prompt,
          ':options': options,
          ':correct': correctOptionIndex,
          ':points': points,
          ':img': imageS3Key || null,
          ':updatedAt': new Date().toISOString(),
        },
        ReturnValues: 'ALL_NEW',
      })
    );

    return ok({ question: updateRes.Attributes });
  } catch (err) {
    return handleError(err);
  }
};
