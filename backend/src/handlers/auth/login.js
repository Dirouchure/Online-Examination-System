const { QueryCommand } = require('@aws-sdk/lib-dynamodb');
const { docClient, TABLES } = require('../../lib/dynamoClient');
const { verifyPassword, signToken } = require('../../lib/auth');
const { createPresignedDownloadUrl } = require('../../lib/s3Client');
const { ok, badRequest, unauthorized, forbidden, handleError, parseBody } = require('../../lib/response');

exports.handler = async (event) => {
  try {
    const body = parseBody(event);
    const email = String(body.email || '').trim().toLowerCase();
    const password = String(body.password || '');

    if (!email || !password) {
      return badRequest('Email and password are required.');
    }

    const result = await docClient.send(
      new QueryCommand({
        TableName: TABLES.USERS,
        IndexName: 'EmailIndex',
        KeyConditionExpression: 'email = :email',
        ExpressionAttributeValues: { ':email': email },
      })
    );

    const user = result.Items && result.Items[0];
    if (!user) {
      return unauthorized('Invalid email or password.');
    }
    if (user.active === false) {
      return forbidden('Your account has been suspended by an administrator.');
    }

    const isValid = await verifyPassword(password, user.passwordHash);
    if (!isValid) {
      return unauthorized('Invalid email or password.');
    }

    const token = signToken(user);
    const avatarUrl = user.avatarS3Key
      ? await createPresignedDownloadUrl(user.avatarS3Key).catch(() => null)
      : null;

    return ok({
      token,
      user: {
        userId: user.userId,
        name: user.name,
        email: user.email,
        role: user.role,
        phone: user.phone || '',
        studentCode: user.studentCode || '',
        bio: user.bio || '',
        avatarS3Key: user.avatarS3Key || null,
        avatarUrl,
        academicLevel: user.academicLevel || null,
        universityYear: user.universityYear || null,
        department: user.department || null,
        preferences: user.preferences || null,
        createdAt: user.createdAt,
        updatedAt: user.updatedAt || null,
      },
    });
  } catch (err) {
    return handleError(err);
  }
};
