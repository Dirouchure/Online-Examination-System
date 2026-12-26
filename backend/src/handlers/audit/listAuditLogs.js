const { QueryCommand, ScanCommand } = require('@aws-sdk/lib-dynamodb');
const { docClient, TABLES } = require('../../lib/dynamoClient');
const { requireAuth } = require('../../lib/auth');
const { ok, handleError } = require('../../lib/response');

exports.handler = async (event) => {
  try {
    const user = requireAuth(event, ['instructor', 'admin']);
    const query = event.queryStringParameters || {};
    const limit = Math.min(Number(query.limit || 50), 200);

    let logs = [];
    if (query.entityId) {
      const res = await docClient.send(
        new QueryCommand({
          TableName: TABLES.AUDIT_LOGS,
          KeyConditionExpression: 'entityId = :eid',
          ExpressionAttributeValues: { ':eid': String(query.entityId) },
          ScanIndexForward: false,
          Limit: limit,
        })
      );
      logs = res.Items || [];
    } else if (user.role === 'admin') {
      const res = await docClient.send(
        new ScanCommand({
          TableName: TABLES.AUDIT_LOGS,
        })
      );
      logs = (res.Items || [])
        .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)))
        .slice(0, limit);
    } else {
      const res = await docClient.send(
        new QueryCommand({
          TableName: TABLES.AUDIT_LOGS,
          IndexName: 'ActorIndex',
          KeyConditionExpression: 'actorId = :aid',
          ExpressionAttributeValues: { ':aid': user.userId },
          ScanIndexForward: false,
          Limit: limit,
        })
      );
      logs = res.Items || [];
    }

    return ok({ logs });
  } catch (err) {
    return handleError(err);
  }
};
