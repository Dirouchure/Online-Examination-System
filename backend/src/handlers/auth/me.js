const { GetCommand } = require('@aws-sdk/lib-dynamodb');
const { docClient, TABLES } = require('../../lib/dynamoClient');
const { requireAuth } = require('../../lib/auth');
const { createPresignedDownloadUrl } = require('../../lib/s3Client');
const { ok, notFound, handleError } = require('../../lib/response');

exports.handler = async (event) => {
  try {
    const decoded = requireAuth(event);

    const res = await docClient.send(
      new GetCommand({
        TableName: TABLES.USERS,
        Key: { userId: decoded.userId },
      })
    );

    if (!res.Item) {
      return notFound('User account not found.');
    }

    const u = res.Item;
    const avatarUrl = u.avatarS3Key
      ? await createPresignedDownloadUrl(u.avatarS3Key).catch(() => null)
      : null;

    return ok({
      user: {
        userId: u.userId,
        name: u.name,
        email: u.email,
        role: u.role,
        phone: u.phone || '',
        studentCode: u.studentCode || '',
        bio: u.bio || '',
        avatarS3Key: u.avatarS3Key || null,
        avatarUrl,
        academicLevel: u.academicLevel || null,
        universityYear: u.universityYear || null,
        department: u.department || null,
        preferences: u.preferences || null,
        createdAt: u.createdAt,
        updatedAt: u.updatedAt || null,
      },
    });
  } catch (err) {
    return handleError(err);
  }
};
