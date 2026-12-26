const { PutCommand, QueryCommand } = require('@aws-sdk/lib-dynamodb');
const { v4: uuidv4 } = require('uuid');
const { docClient, TABLES } = require('../../lib/dynamoClient');
const { hashPassword, signToken } = require('../../lib/auth');
const { isValidAcademicLevel, normalizeAcademicLevel } = require('../../lib/academicLevels');
const { created, badRequest, conflict, handleError, parseBody } = require('../../lib/response');

const VALID_ROLES = ['student', 'instructor'];

exports.handler = async (event) => {
  try {
    const body = parseBody(event);
    const name = String(body.name || '').trim();
    const email = String(body.email || '').trim().toLowerCase();
    const password = String(body.password || '');
    const role = String(body.role || 'student').toLowerCase();
    const rawLevel = body.academicLevel;
    const universityYear =
      role === 'student' && rawLevel === 'university' && body.universityYear
        ? String(body.universityYear).trim()
        : null;
    const department =
      role === 'student' && rawLevel === 'university' && body.department
        ? String(body.department).trim()
        : null;
    const studentCode =
      role === 'student' && body.studentCode ? String(body.studentCode).trim() : '';
    const phone = role === 'student' && body.phone ? String(body.phone).trim() : '';

    if (!name || !email || password.length < 6) {
      return badRequest('Name, valid email, and password (min 6 chars) are required.');
    }
    if (!VALID_ROLES.includes(role)) {
      return badRequest('Role must be either "student" or "instructor".');
    }
    if (rawLevel !== undefined && rawLevel !== '' && !isValidAcademicLevel(rawLevel)) {
      return badRequest('academicLevel must be grade_9, grade_10, grade_11, grade_12, or university.');
    }
    if (role === 'student' && rawLevel === 'university' && (!universityYear || !department)) {
      return badRequest('University year and department are required for university students.');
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
      universityYear,
      department,
      studentCode,
      phone,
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

    const token = signToken(user);
    return created({
      token,
      user: {
        userId: user.userId,
        name: user.name,
        email: user.email,
        role: user.role,
        academicLevel: user.academicLevel,
        universityYear: user.universityYear,
        department: user.department,
        studentCode: user.studentCode,
        phone: user.phone,
      },
    });
  } catch (err) {
    return handleError(err);
  }
};
