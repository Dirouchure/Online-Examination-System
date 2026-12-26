const { PutCommand } = require('@aws-sdk/lib-dynamodb');
const { v4: uuidv4 } = require('uuid');
const { docClient, TABLES } = require('./dynamoClient');

/**
 * Writes an immutable audit event to DynamoDB AuditLogs table.
 * Fails silently with console.warn so audit logging never blocks primary operations.
 */
async function logAuditEvent({ entityId, action, actorId, actorRole, details = {} }) {
  try {
    const timestamp = new Date().toISOString();
    const item = {
      entityId: String(entityId || actorId || 'system'),
      eventKey: `${timestamp}#${uuidv4()}`,
      action,
      actorId: String(actorId || 'system'),
      actorRole: String(actorRole || 'system'),
      details,
      createdAt: timestamp,
    };

    await docClient.send(
      new PutCommand({
        TableName: TABLES.AUDIT_LOGS,
        Item: item,
      })
    );
    return item;
  } catch (err) {
    console.warn('Audit log write skipped:', err.message);
    return null;
  }
}

module.exports = {
  logAuditEvent,
};
