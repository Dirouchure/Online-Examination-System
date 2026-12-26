const { ScanCommand } = require('@aws-sdk/lib-dynamodb');
const { docClient, TABLES } = require('../../lib/dynamoClient');
const { requireAuth } = require('../../lib/auth');
const { ok, handleError } = require('../../lib/response');

exports.handler = async (event) => {
  try {
    requireAuth(event, 'admin');

    const res = await docClient.send(new ScanCommand({ TableName: TABLES.USERS }));
    const users = (res.Items || [])
      .map(({ passwordHash, ...safeUser }) => ({
        ...safeUser,
        active: safeUser.active !== false,
      }))
      .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));

    return ok({ users });
  } catch (err) {
    return handleError(err);
  }
};
