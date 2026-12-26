const { ScanCommand } = require('@aws-sdk/lib-dynamodb');
const { docClient, TABLES } = require('../../lib/dynamoClient');
const { requireAuth } = require('../../lib/auth');
const { ok, handleError } = require('../../lib/response');

exports.handler = async (event) => {
  try {
    requireAuth(event, ['instructor', 'admin']);
    const res = await docClient.send(new ScanCommand({ TableName: TABLES.USERS }));
    const users = (res.Items || [])
      .filter((user) => user.role === 'student')
      .map(({ passwordHash, ...safeUser }) => ({ ...safeUser, active: safeUser.active !== false }))
      .sort((a, b) => String(a.name || '').localeCompare(String(b.name || '')));

    return ok({ users });
  } catch (err) {
    return handleError(err);
  }
};
