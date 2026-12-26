const { GetCommand, QueryCommand, DeleteCommand } = require('@aws-sdk/lib-dynamodb');
const { docClient, TABLES } = require('../../lib/dynamoClient');
const { requireAuth } = require('../../lib/auth');
const { deleteObject } = require('../../lib/s3Client');
const { logAuditEvent } = require('../../lib/auditLogger');
const { ok, notFound, forbidden, handleError } = require('../../lib/response');

exports.handler = async (event) => {
  try {
    const user = requireAuth(event, ['instructor', 'admin']);
    const examId = event.pathParameters && event.pathParameters.examId;

    const existingRes = await docClient.send(
      new GetCommand({
        TableName: TABLES.EXAMS,
        Key: { examId },
      })
    );
    const exam = existingRes.Item;
    if (!exam) return notFound('Exam not found.');
    if (user.role !== 'admin' && exam.createdBy !== user.userId) {
      return forbidden('You can only delete your own exams.');
    }

    const qRes = await docClient.send(
      new QueryCommand({
        TableName: TABLES.QUESTIONS,
        KeyConditionExpression: 'examId = :examId',
        ExpressionAttributeValues: { ':examId': examId },
      })
    );

    const questions = qRes.Items || [];
    await Promise.all(
      questions.map(async (q) => {
        if (q.imageS3Key) {
          await deleteObject(q.imageS3Key).catch(() => null);
        }
        await docClient.send(
          new DeleteCommand({
            TableName: TABLES.QUESTIONS,
            Key: { examId, questionId: q.questionId },
          })
        );
      })
    );

    await docClient.send(
      new DeleteCommand({
        TableName: TABLES.EXAMS,
        Key: { examId },
      })
    );

    await logAuditEvent({
      entityId: examId,
      action: 'EXAM_DELETED',
      actorId: user.userId,
      actorRole: user.role,
      details: { title: exam.title, deletedQuestionsCount: questions.length },
    });

    return ok({
      deletedExamId: examId,
      deletedQuestionsCount: questions.length,
    });
  } catch (err) {
    return handleError(err);
  }
};
