const { GetCommand, UpdateCommand, QueryCommand } = require('@aws-sdk/lib-dynamodb');
const { docClient, TABLES } = require('../../lib/dynamoClient');
const { requireAuth } = require('../../lib/auth');
const { logAuditEvent } = require('../../lib/auditLogger');
const { isValidAcademicLevel, normalizeAcademicLevel } = require('../../lib/academicLevels');
const { ok, badRequest, notFound, handleError, parseBody } = require('../../lib/response');

exports.handler = async (event) => {
  try {
    const actor = requireAuth(event, ['instructor', 'admin']);
    const userId = event.pathParameters && event.pathParameters.userId;
    const body = parseBody(event);
    const existingRes = await docClient.send(
      new GetCommand({ TableName: TABLES.USERS, Key: { userId } })
    );
    const existing = existingRes.Item;
    if (!existing) return notFound('Student not found.');
    if (existing.role !== 'student') return badRequest('Only student accounts can be updated here.');

    const name = body.name !== undefined ? String(body.name).trim() : existing.name;
    const email = body.email !== undefined ? String(body.email).trim().toLowerCase() : existing.email;
    if (!name) return badRequest('Name is required.');
    if (!email || !email.includes('@')) return badRequest('A valid email is required.');

    if (email !== existing.email) {
      const duplicateRes = await docClient.send(
        new QueryCommand({
          TableName: TABLES.USERS,
          IndexName: 'EmailIndex',
          KeyConditionExpression: 'email = :email',
          ExpressionAttributeValues: { ':email': email },
        })
      );
      if ((duplicateRes.Items || []).some((item) => item.userId !== userId)) {
        return badRequest('Email is already in use.');
      }
    }

    let academicLevel = existing.academicLevel || null;
    if (body.academicLevel !== undefined) {
      if (!isValidAcademicLevel(body.academicLevel)) {
        return badRequest('Invalid academic level.');
      }
      academicLevel = normalizeAcademicLevel(body.academicLevel);
    }
    const active = body.active !== undefined ? Boolean(body.active) : existing.active !== false;

    const updateRes = await docClient.send(
      new UpdateCommand({
        TableName: TABLES.USERS,
        Key: { userId },
        UpdateExpression:
          'SET #name = :name, email = :email, academicLevel = :level, active = :active, updatedAt = :updatedAt',
        ExpressionAttributeNames: { '#name': 'name' },
        ExpressionAttributeValues: {
          ':name': name,
          ':email': email,
          ':level': academicLevel,
          ':active': active,
          ':updatedAt': new Date().toISOString(),
        },
        ReturnValues: 'ALL_NEW',
      })
    );

    await logAuditEvent({
      entityId: userId,
      action: 'STUDENT_UPDATED',
      actorId: actor.userId,
      actorRole: actor.role,
      details: { name, email, academicLevel, active },
    });
    const { passwordHash, ...safeUser } = updateRes.Attributes;
    return ok({ user: safeUser });
  } catch (err) {
    return handleError(err);
  }
};
