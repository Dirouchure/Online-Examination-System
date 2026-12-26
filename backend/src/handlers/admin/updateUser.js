const { GetCommand, UpdateCommand, QueryCommand } = require('@aws-sdk/lib-dynamodb');
const { docClient, TABLES } = require('../../lib/dynamoClient');
const { requireAuth } = require('../../lib/auth');
const { logAuditEvent } = require('../../lib/auditLogger');
const { isValidAcademicLevel, normalizeAcademicLevel } = require('../../lib/academicLevels');
const { ok, badRequest, notFound, handleError, parseBody } = require('../../lib/response');

const VALID_ROLES = ['student', 'instructor', 'admin'];

exports.handler = async (event) => {
  try {
    const admin = requireAuth(event, 'admin');
    const userId = event.pathParameters && event.pathParameters.userId;
    const body = parseBody(event);

    const existingRes = await docClient.send(
      new GetCommand({
        TableName: TABLES.USERS,
        Key: { userId },
      })
    );
    const existing = existingRes.Item;
    if (!existing) return notFound('User not found.');

    const nextName = body.name !== undefined ? String(body.name).trim() : existing.name;
    const nextEmail =
      body.email !== undefined ? String(body.email).trim().toLowerCase() : existing.email;
    if (!nextName) return badRequest('Name is required.');
    if (!nextEmail || !nextEmail.includes('@')) return badRequest('A valid email is required.');
    if (nextEmail !== existing.email) {
      const duplicateRes = await docClient.send(
        new QueryCommand({
          TableName: TABLES.USERS,
          IndexName: 'EmailIndex',
          KeyConditionExpression: 'email = :email',
          ExpressionAttributeValues: { ':email': nextEmail },
        })
      );
      if ((duplicateRes.Items || []).some((item) => item.userId !== userId)) {
        return badRequest('Email is already in use.');
      }
    }

    const rawNextRole = body.role !== undefined ? String(body.role).toLowerCase() : existing.role;
    const nextRole = rawNextRole === 'manager' ? 'admin' : rawNextRole;
    const nextActive =
      body.active !== undefined ? Boolean(body.active) : existing.active !== false;
    let nextLevel = existing.academicLevel || null;
    if (body.academicLevel !== undefined) {
      if (body.academicLevel === null || body.academicLevel === '') {
        nextLevel = null;
      } else if (!isValidAcademicLevel(body.academicLevel)) {
        return badRequest('academicLevel must be grade_9, grade_10, grade_11, grade_12, or university.');
      } else {
        nextLevel = normalizeAcademicLevel(body.academicLevel);
      }
    }

    if (!VALID_ROLES.includes(nextRole)) {
      return badRequest('Role must be student, instructor, or admin.');
    }
    if (userId === admin.userId && (!nextActive || nextRole !== 'admin')) {
      return badRequest('You cannot demote or suspend your own admin account.');
    }

    const updateRes = await docClient.send(
      new UpdateCommand({
        TableName: TABLES.USERS,
        Key: { userId },
        UpdateExpression:
          'SET #name = :name, email = :email, #role = :role, active = :active, academicLevel = :lvl, updatedAt = :updatedAt',
        ExpressionAttributeNames: { '#name': 'name', '#role': 'role' },
        ExpressionAttributeValues: {
          ':name': nextName,
          ':email': nextEmail,
          ':role': nextRole,
          ':active': nextActive,
          ':lvl': nextLevel,
          ':updatedAt': new Date().toISOString(),
        },
        ReturnValues: 'ALL_NEW',
      })
    );

    await logAuditEvent({
      entityId: userId,
      action: 'ADMIN_USER_UPDATED',
      actorId: admin.userId,
      actorRole: admin.role,
      details: { role: nextRole, active: nextActive, academicLevel: nextLevel },
    });

    const { passwordHash, ...safeUser } = updateRes.Attributes;
    return ok({ user: safeUser });
  } catch (err) {
    return handleError(err);
  }
};
