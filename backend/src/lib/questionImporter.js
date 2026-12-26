const { GetCommand, PutCommand, UpdateCommand } = require('@aws-sdk/lib-dynamodb');
const { v4: uuidv4 } = require('uuid');
const { docClient, TABLES } = require('./dynamoClient');
const { getJsonObject } = require('./s3Client');
const { logAuditEvent } = require('./auditLogger');

/**
 * Validates and bulk-imports an array of questions stored in S3 JSON into DynamoDB.
 */
async function importQuestionsFromS3({ bucket, s3Key, examId, actorId = 's3-trigger', actorRole = 'system' }) {
  const examRes = await docClient.send(
    new GetCommand({
      TableName: TABLES.EXAMS,
      Key: { examId },
    })
  );

  const exam = examRes.Item;
  if (!exam) {
    const err = new Error(`Target exam "${examId}" not found for import.`);
    err.statusCode = 404;
    throw err;
  }

  const payload = await getJsonObject(bucket, s3Key);
  const rawList = Array.isArray(payload) ? payload : payload && Array.isArray(payload.questions) ? payload.questions : null;
  if (!rawList || rawList.length === 0) {
    const err = new Error('S3 JSON must be a non-empty array of questions (or { questions: [...] }).');
    err.statusCode = 400;
    throw err;
  }

  const now = new Date().toISOString();
  const imported = [];

  for (const item of rawList) {
    const prompt = String(item.prompt || '').trim();
    const options = Array.isArray(item.options)
      ? item.options.map((o) => String(o).trim()).filter(Boolean)
      : [];
    const correctOptionIndex = Number(item.correctOptionIndex);
    const points = item.points !== undefined ? Number(item.points) : 1;

    if (
      !prompt ||
      options.length < 2 ||
      !Number.isInteger(correctOptionIndex) ||
      correctOptionIndex < 0 ||
      correctOptionIndex >= options.length ||
      !Number.isFinite(points) ||
      points <= 0
    ) {
      const err = new Error(`Invalid question entry in import file: "${prompt || 'empty prompt'}"`);
      err.statusCode = 400;
      throw err;
    }

    const question = {
      examId,
      questionId: uuidv4(),
      prompt,
      options,
      correctOptionIndex,
      points,
      importedFromS3Key: s3Key,
      createdAt: now,
    };

    await docClient.send(
      new PutCommand({
        TableName: TABLES.QUESTIONS,
        Item: question,
      })
    );
    imported.push(question);
  }

  await docClient.send(
    new UpdateCommand({
      TableName: TABLES.EXAMS,
      Key: { examId },
      UpdateExpression: 'SET questionCount = if_not_exists(questionCount, :zero) + :inc',
      ExpressionAttributeValues: {
        ':zero': 0,
        ':inc': imported.length,
      },
    })
  );

  await logAuditEvent({
    entityId: examId,
    action: 'S3_BULK_IMPORT',
    actorId,
    actorRole,
    details: { s3Key, importedCount: imported.length },
  });

  return { examId, importedCount: imported.length, questions: imported };
}

module.exports = {
  importQuestionsFromS3,
};
