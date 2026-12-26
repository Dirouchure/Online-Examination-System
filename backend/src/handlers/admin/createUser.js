const { PutCommand, QueryCommand } = require('@aws-sdk/lib-dynamodb');
const { v4: uuidv4 } = require('uuid');
const { docClient, TABLES } = require('../../lib/dynamoClient');
const { hashPassword, requireAuth } = require('../../lib/auth');
const { logAuditEvent } = require('../../lib/auditLogger');
const { isValidAcademicLevel, normalizeAcademicLevel } = require('../../lib/academicLevels');
const { created, badRequest, conflict, handleError, parseBody } = require('../../lib/response');

const VALID_ROLES = ['student', 'instructor', 'admin'];

exports.handler = async (event) => {
  try {
    const admin = requireAuth(event, 'admin');
    const body = parseBody(event);

    const name = String(body.name || '').trim();
    const email = String(body.email || '').trim().toLowerCase();
    const password = String(body.password || '');
    const rawRole = String(body.role || 'student').toLowerCase();
    const role = rawRole === 'manager' ? 'admin' : rawRole;
    const rawLevel = body.academicLevel;

    if (!name || !email || password.length < 6) {
      return badRequest('Name, valid email, and password (min 6 chars) are required.');
    }
    if (!VALID_ROLES.includes(role)) {
      return badRequest('Role must be student, instructor, or admin.');
    }
    if (rawLevel !== undefined && rawLevel !== '' && !isValidAcademicLevel(rawLevel)) {
      return badRequest('academicLevel must be grade_9, grade_10, grade_11, grade_12, or university.');
    }
    const academicLevel =
      role === 'student'
        ? normalizeAcademicLevel(rawLevel, 'grade_9')
        : rawLevel
          ? normalizeAcademicLevel(rawLevel)
          : null;

    const existing = await docClient.send(
      new QueryCommand({
        TableName: TABLES.USERS,
        IndexName: 'EmailIndex',
        KeyConditionExpression: 'email = :email',
        ExpressionAttributeValues: { ':email': email },
      })
    );
    if (existing.Items && existing.Items.length > 0) {
      return conflict('An account with this email already exists.');
    }

    const user = {
      userId: uuidv4(),
      name,
      email,
      role,
      academicLevel,
      active: true,
      passwordHash: await hashPassword(password),
      createdAt: new Date().toISOString(),
    };

    await docClient.send(
      new PutCommand({
        TableName: TABLES.USERS,
        Item: user,
      })
    );

    await logAuditEvent({
      entityId: user.userId,
      action: 'ADMIN_USER_CREATED',
      actorId: admin.userId,
      actorRole: admin.role,
      details: { email: user.email, role: user.role },
    });

    const { passwordHash, ...safeUser } = user;
    return created({ user: safeUser });
  } catch (err) {
    return handleError(err);
  }
};
