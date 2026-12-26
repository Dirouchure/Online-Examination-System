const { PutCommand } = require('@aws-sdk/lib-dynamodb');
const { v4: uuidv4 } = require('uuid');
const { docClient, TABLES } = require('../../lib/dynamoClient');
const { requireAuth } = require('../../lib/auth');
const { logAuditEvent } = require('../../lib/auditLogger');
const { isValidAcademicLevel, normalizeAcademicLevel } = require('../../lib/academicLevels');
const { created, badRequest, handleError, parseBody } = require('../../lib/response');

exports.handler = async (event) => {
  try {
    const user = requireAuth(event, ['instructor', 'admin']);
    const body = parseBody(event);

    const title = String(body.title || '').trim();
    const description = String(body.description || '').trim();
    const durationMinutes = Number(body.durationMinutes);
    const passingScore = body.passingScore !== undefined ? Number(body.passingScore) : 50;
    const maxAttempts = body.maxAttempts !== undefined ? Number(body.maxAttempts) : 0;
    const accessCode = body.accessCode ? String(body.accessCode).trim() : null;
    const rawLevel = body.academicLevel;
    const subject = String(body.subject || '').trim();
    const difficulty = ['Beginner', 'Intermediate', 'Advanced'].includes(body.difficulty)
      ? body.difficulty
      : 'Intermediate';
    const status = body.status === 'draft' ? 'draft' : 'published';

    if (rawLevel !== undefined && rawLevel !== '' && !isValidAcademicLevel(rawLevel)) {
      return badRequest('academicLevel must be grade_9, grade_10, grade_11, grade_12, or university.');
    }
    const academicLevel = normalizeAcademicLevel(rawLevel, 'university');
    const universityYear =
      academicLevel === 'university' && body.universityYear
        ? String(body.universityYear).trim()
        : null;
    const department =
      academicLevel === 'university' && body.department ? String(body.department).trim() : null;
    const course =
      academicLevel === 'university' && body.course ? String(body.course).trim() : null;

    if (!title || !Number.isFinite(durationMinutes) || durationMinutes <= 0) {
      return badRequest('Exam title and a positive durationMinutes are required.');
    }
    if (!Number.isFinite(passingScore) || passingScore < 0 || passingScore > 100) {
      return badRequest('passingScore must be between 0 and 100.');
    }
    if (!Number.isInteger(maxAttempts) || maxAttempts < 0) {
      return badRequest('maxAttempts must be 0 (unlimited) or a positive integer.');
    }

    const exam = {
      examId: uuidv4(),
      title,
      description,
      durationMinutes,
      passingScore,
      maxAttempts,
      accessCode,
      academicLevel,
      subject,
      difficulty,
      universityYear,
      department,
      course,
      createdBy: user.userId,
      creatorName: user.name,
      status,
      questionCount: 0,
      createdAt: new Date().toISOString(),
    };

    await docClient.send(
      new PutCommand({
        TableName: TABLES.EXAMS,
        Item: exam,
      })
    );

    await logAuditEvent({
      entityId: exam.examId,
      action: 'EXAM_CREATED',
      actorId: user.userId,
      actorRole: user.role,
      details: {
        title: exam.title,
        academicLevel: exam.academicLevel,
        status: exam.status,
        protectedByCode: Boolean(accessCode),
      },
    });

    return created({ exam });
  } catch (err) {
    return handleError(err);
  }
};
