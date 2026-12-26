const { GetCommand, DeleteCommand } = require('@aws-sdk/lib-dynamodb');
const { docClient, TABLES } = require('../../lib/dynamoClient');
const { requireAuth } = require('../../lib/auth');
const { logAuditEvent } = require('../../lib/auditLogger');
const { ok, badRequest, notFound, handleError } = require('../../lib/response');

exports.handler = async (event) => {
  try {
    const admin = requireAuth(event, 'admin');
    const userId = event.pathParameters && event.pathParameters.userId;

    if (userId === admin.userId) {
      return badRequest('You cannot delete your own admin account.');
    }

    const existingRes = await docClient.send(
      new GetCommand({
        TableName: TABLES.USERS,
        Key: { userId },
      })
    );
    if (!existingRes.Item) return notFound('User not found.');

    await docClient.send(
      new DeleteCommand({
        TableName: TABLES.USERS,
        Key: { userId },
      })
    );

    await logAuditEvent({
      entityId: userId,
      action: 'ADMIN_USER_DELETED',
      actorId: admin.userId,
      actorRole: admin.role,
      details: { email: existingRes.Item.email },
    });

    return ok({ deletedUserId: userId });
  } catch (err) {
    return handleError(err);
  }
};
