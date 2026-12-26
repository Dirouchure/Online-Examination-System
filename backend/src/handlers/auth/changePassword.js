const { GetCommand, UpdateCommand } = require('@aws-sdk/lib-dynamodb');
const { docClient, TABLES } = require('../../lib/dynamoClient');
const { hashPassword, verifyPassword, requireAuth } = require('../../lib/auth');
const { logAuditEvent } = require('../../lib/auditLogger');
const { ok, badRequest, unauthorized, notFound, handleError, parseBody } = require('../../lib/response');

exports.handler = async (event) => {
  try {
    const decoded = requireAuth(event);
    const body = parseBody(event);

    const currentPassword = String(body.currentPassword || '');
    const newPassword = String(body.newPassword || '');

    if (!currentPassword || newPassword.length < 6) {
      return badRequest('currentPassword and newPassword (min 6 chars) are required.');
    }

    const userRes = await docClient.send(
      new GetCommand({
        TableName: TABLES.USERS,
        Key: { userId: decoded.userId },
      })
    );
    const user = userRes.Item;
    if (!user) return notFound('User account not found.');

    const matches = await verifyPassword(currentPassword, user.passwordHash);
    if (!matches) {
      return unauthorized('Current password is incorrect.');
    }

    const nextHash = await hashPassword(newPassword);
    await docClient.send(
      new UpdateCommand({
        TableName: TABLES.USERS,
        Key: { userId: decoded.userId },
        UpdateExpression: 'SET passwordHash = :hash, updatedAt = :updatedAt',
        ExpressionAttributeValues: {
          ':hash': nextHash,
          ':updatedAt': new Date().toISOString(),
        },
      })
    );

    await logAuditEvent({
      entityId: decoded.userId,
      action: 'PASSWORD_CHANGED',
      actorId: decoded.userId,
      actorRole: decoded.role,
    });

    return ok({ message: 'Password updated successfully.' });
  } catch (err) {
    return handleError(err);
  }
};
