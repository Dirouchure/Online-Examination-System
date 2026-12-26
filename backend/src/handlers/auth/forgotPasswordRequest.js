const crypto = require('crypto');
const { QueryCommand, UpdateCommand } = require('@aws-sdk/lib-dynamodb');
const { docClient, TABLES } = require('../../lib/dynamoClient');
const { isEmailConfigured, sendPasswordResetCode } = require('../../lib/email');
const { ok, serviceUnavailable, handleError, parseBody } = require('../../lib/response');

function resetCodeHash(email, code) {
  return crypto.createHash('sha256').update(`${email}:${code}`).digest('hex');
}

exports.handler = async (event) => {
  try {
    const body = parseBody(event);
    const email = String(body.email || '').trim().toLowerCase();
    if (!email) return ok({ message: 'If an account exists for that email, a reset code was sent.' });

    if (!isEmailConfigured()) {
      return serviceUnavailable('Email delivery is not configured. Configure SMTP settings in the backend environment.');
    }

    const existing = await docClient.send(
      new QueryCommand({
        TableName: TABLES.USERS,
        IndexName: 'EmailIndex',
        KeyConditionExpression: 'email = :email',
        ExpressionAttributeValues: { ':email': email },
      })
    );

    if (!existing.Items || existing.Items.length === 0) {
      return ok({ message: 'If an account exists for that email, a reset code was sent.' });
    }

    const user = existing.Items[0];
    const code = String(crypto.randomInt(0, 1000000)).padStart(6, '0');
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000).toISOString();

    await docClient.send(
      new UpdateCommand({
        TableName: TABLES.USERS,
        Key: { userId: user.userId },
        UpdateExpression:
          'SET passwordResetCodeHash = :hash, passwordResetExpiresAt = :expires, passwordResetAttempts = :attempts',
        ExpressionAttributeValues: {
          ':hash': resetCodeHash(email, code),
          ':expires': expiresAt,
          ':attempts': 0,
        },
      })
    );

    await sendPasswordResetCode(email, code);
    return ok({ message: 'If an account exists for that email, a reset code was sent.' });
  } catch (err) {
    if (err.message === 'Email delivery is not configured') {
      return serviceUnavailable('Email delivery is not configured. Configure SMTP settings in the backend environment.');
    }
    return handleError(err);
  }
};
