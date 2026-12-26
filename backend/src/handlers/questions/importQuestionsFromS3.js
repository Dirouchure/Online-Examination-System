const { GetCommand } = require('@aws-sdk/lib-dynamodb');
const { docClient, TABLES } = require('../../lib/dynamoClient');
const { requireAuth } = require('../../lib/auth');
const { S3_BUCKET_NAME } = require('../../lib/s3Client');
const { importQuestionsFromS3 } = require('../../lib/questionImporter');
const { created, badRequest, notFound, forbidden, handleError, parseBody } = require('../../lib/response');

exports.handler = async (event) => {
  try {
    const user = requireAuth(event, ['instructor', 'admin']);
    const examId = event.pathParameters && event.pathParameters.examId;
    const body = parseBody(event);
    const s3Key = String(body.s3Key || '').trim();

    if (!s3Key) {
      return badRequest('s3Key is required.');
    }

    const examRes = await docClient.send(
      new GetCommand({
        TableName: TABLES.EXAMS,
        Key: { examId },
      })
    );
    const exam = examRes.Item;
    if (!exam) return notFound('Exam not found.');
    if (user.role !== 'admin' && exam.createdBy !== user.userId) {
      return forbidden('You can only import questions into your own exams.');
    }

    const summary = await importQuestionsFromS3({
      bucket: S3_BUCKET_NAME,
      s3Key,
      examId,
      actorId: user.userId,
      actorRole: user.role,
    });

    return created(summary);
  } catch (err) {
    return handleError(err);
  }
};
