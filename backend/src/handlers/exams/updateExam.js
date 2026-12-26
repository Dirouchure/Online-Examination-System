const { GetCommand, UpdateCommand } = require('@aws-sdk/lib-dynamodb');
const { docClient, TABLES } = require('../../lib/dynamoClient');
const { requireAuth } = require('../../lib/auth');
const { logAuditEvent } = require('../../lib/auditLogger');
const { isValidAcademicLevel, normalizeAcademicLevel } = require('../../lib/academicLevels');
const { ok, badRequest, notFound, forbidden, handleError, parseBody } = require('../../lib/response');

exports.handler = async (event) => {
  try {
    const user = requireAuth(event, ['instructor', 'admin']);
    const examId = event.pathParameters && event.pathParameters.examId;
    const body = parseBody(event);

    const existingRes = await docClient.send(
      new GetCommand({
        TableName: TABLES.EXAMS,
        Key: { examId },
      })
    );
    const exam = existingRes.Item;
    if (!exam) return notFound('Exam not found.');
    if (user.role !== 'admin' && exam.createdBy !== user.userId) {
      return forbidden('You can only update your own exams.');
    }

    const title = body.title !== undefined ? String(body.title).trim() : exam.title;
    const description =
      body.description !== undefined ? String(body.description).trim() : exam.description;
    const durationMinutes =
      body.durationMinutes !== undefined ? Number(body.durationMinutes) : exam.durationMinutes;
    const passingScore =
      body.passingScore !== undefined ? Number(body.passingScore) : (exam.passingScore ?? 50);
    const maxAttempts =
      body.maxAttempts !== undefined ? Number(body.maxAttempts) : (exam.maxAttempts ?? 0);
    const accessCode =
      body.accessCode !== undefined
        ? body.accessCode
          ? String(body.accessCode).trim()
          : null
        : (exam.accessCode ?? null);
    const subject = body.subject !== undefined ? String(body.subject).trim() : (exam.subject || '');
    const difficulty =
      body.difficulty !== undefined && ['Beginner', 'Intermediate', 'Advanced'].includes(body.difficulty)
        ? body.difficulty
        : (exam.difficulty || 'Intermediate');
    let academicLevel = exam.academicLevel || 'university';
    if (body.academicLevel !== undefined) {
      if (!isValidAcademicLevel(body.academicLevel)) {
        return badRequest('academicLevel must be grade_9, grade_10, grade_11, grade_12, or university.');
      }
      academicLevel = normalizeAcademicLevel(body.academicLevel);
    }
    const universityYear =
      academicLevel === 'university'
        ? body.universityYear !== undefined
          ? (body.universityYear ? String(body.universityYear).trim() : null)
          : (exam.universityYear || null)
        : null;
    const department =
      academicLevel === 'university'
        ? body.department !== undefined
          ? (body.department ? String(body.department).trim() : null)
          : (exam.department || null)
        : null;
    const course =
      academicLevel === 'university'
        ? body.course !== undefined
          ? (body.course ? String(body.course).trim() : null)
          : (exam.course || null)
        : null;
    const status =
      body.status !== undefined
        ? body.status === 'draft'
          ? 'draft'
          : 'published'
        : exam.status;

    if (!title || !Number.isFinite(durationMinutes) || durationMinutes <= 0) {
      return badRequest('Valid title and positive durationMinutes are required.');
    }
    if (!Number.isFinite(passingScore) || passingScore < 0 || passingScore > 100) {
      return badRequest('passingScore must be between 0 and 100.');
    }
    if (!Number.isInteger(maxAttempts) || maxAttempts < 0) {
      return badRequest('maxAttempts must be 0 or a positive integer.');
    }

    const updatedAt = new Date().toISOString();

    const updateRes = await docClient.send(
      new UpdateCommand({
        TableName: TABLES.EXAMS,
        Key: { examId },
        UpdateExpression:
          'SET title = :title, description = :desc, durationMinutes = :dur, passingScore = :pass, maxAttempts = :maxA, accessCode = :code, academicLevel = :lvl, subject = :subj, difficulty = :diff, universityYear = :uy, department = :dept, course = :crs, #status = :status, updatedAt = :updatedAt',
        ExpressionAttributeNames: { '#status': 'status' },
        ExpressionAttributeValues: {
          ':title': title,
          ':desc': description,
          ':dur': durationMinutes,
          ':pass': passingScore,
          ':maxA': maxAttempts,
          ':code': accessCode,
          ':lvl': academicLevel,
          ':subj': subject,
          ':diff': difficulty,
          ':uy': universityYear,
          ':dept': department,
          ':crs': course,
          ':status': status,
          ':updatedAt': updatedAt,
        },
        ReturnValues: 'ALL_NEW',
      })
    );

    await logAuditEvent({
      entityId: examId,
      action: 'EXAM_UPDATED',
      actorId: user.userId,
      actorRole: user.role,
      details: { status, academicLevel, protectedByCode: Boolean(accessCode) },
    });

    return ok({ exam: updateRes.Attributes });
  } catch (err) {
    return handleError(err);
  }
};
