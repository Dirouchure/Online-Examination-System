const crypto = require('crypto');
const { QueryCommand, UpdateCommand } = require('@aws-sdk/lib-dynamodb');
const { docClient, TABLES } = require('../../lib/dynamoClient');
const { hashPassword } = require('../../lib/auth');
const { ok, badRequest, unauthorized, handleError, parseBody } = require('../../lib/response');

function resetCodeHash(email, code) {
  return crypto.createHash('sha256').update(`${email}:${code}`).digest('hex');
}

exports.handler = async (event) => {
  try {
    const body = parseBody(event);
    const email = String(body.email || '').trim().toLowerCase();
    const code = String(body.code || '').trim();
    const newPassword = String(body.newPassword || '');

    if (!email || !/^\d{6}$/.test(code) || newPassword.length < 6) {
      return badRequest('Email, a 6-digit code, and a new password (min 6 chars) are required.');
    }

    const existing = await docClient.send(
      new QueryCommand({
        TableName: TABLES.USERS,
        IndexName: 'EmailIndex',
        KeyConditionExpression: 'email = :email',
        ExpressionAttributeValues: { ':email': email },
      })
    );
    const user = existing.Items && existing.Items[0];
    if (!user || !user.passwordResetCodeHash || !user.passwordResetExpiresAt) {
      return unauthorized('Reset code is invalid or has expired.');
    }
    if (new Date(user.passwordResetExpiresAt).getTime() < Date.now()) {
      return unauthorized('Reset code is invalid or has expired.');
    }
    if ((user.passwordResetAttempts || 0) >= 5) {
      return unauthorized('Too many reset attempts. Request a new code.');
    }

    const suppliedHash = resetCodeHash(email, code);
    if (
      suppliedHash.length !== user.passwordResetCodeHash.length ||
      !crypto.timingSafeEqual(Buffer.from(suppliedHash), Buffer.from(user.passwordResetCodeHash))
    ) {
      await docClient.send(
        new UpdateCommand({
          TableName: TABLES.USERS,
          Key: { userId: user.userId },
          UpdateExpression: 'SET passwordResetAttempts = :attempts',
          ExpressionAttributeValues: { ':attempts': (user.passwordResetAttempts || 0) + 1 },
        })
      );
      return unauthorized('Reset code is invalid.');
    }

    await docClient.send(
      new UpdateCommand({
        TableName: TABLES.USERS,
        Key: { userId: user.userId },
        UpdateExpression:
          'SET passwordHash = :hash, updatedAt = :updatedAt REMOVE passwordResetCodeHash, passwordResetExpiresAt, passwordResetAttempts',
        ExpressionAttributeValues: {
          ':hash': await hashPassword(newPassword),
          ':updatedAt': new Date().toISOString(),
        },
      })
    );

    return ok({ message: 'Password reset successfully.' });
  } catch (err) {
    return handleError(err);
  }
};
