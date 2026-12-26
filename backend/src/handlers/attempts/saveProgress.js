const { GetCommand, UpdateCommand } = require('@aws-sdk/lib-dynamodb');
const { docClient, TABLES } = require('../../lib/dynamoClient');
const { requireAuth } = require('../../lib/auth');
const { ok, notFound, forbidden, conflict, handleError, parseBody } = require('../../lib/response');

exports.handler = async (event) => {
  try {
    const user = requireAuth(event, 'student');
    const attemptId = event.pathParameters && event.pathParameters.attemptId;
    const body = parseBody(event);

    const attemptRes = await docClient.send(
      new GetCommand({
        TableName: TABLES.ATTEMPTS,
        Key: { attemptId },
      })
    );

    const attempt = attemptRes.Item;
    if (!attempt) return notFound('Exam attempt not found.');
    if (attempt.studentId !== user.userId) {
      return forbidden('You cannot update another student attempt.');
    }
    if (attempt.status === 'submitted') {
      return conflict('This attempt has already been submitted.');
    }

    const answers = body.answers && typeof body.answers === 'object' ? body.answers : (attempt.answers || {});
    const tabSwitchCount =
      body.tabSwitchCount !== undefined
        ? Math.max(Number(attempt.tabSwitchCount || 0), Number(body.tabSwitchCount) || 0)
        : (attempt.tabSwitchCount || 0);
    const savedAt = new Date().toISOString();

    await docClient.send(
      new UpdateCommand({
        TableName: TABLES.ATTEMPTS,
        Key: { attemptId },
        UpdateExpression: 'SET answers = :answers, tabSwitchCount = :tabs, lastSavedAt = :savedAt',
        ExpressionAttributeValues: {
          ':answers': answers,
          ':tabs': tabSwitchCount,
          ':savedAt': savedAt,
        },
      })
    );

    return ok({
      attemptId,
      savedAt,
      tabSwitchCount,
    });
  } catch (err) {
    return handleError(err);
  }
};
