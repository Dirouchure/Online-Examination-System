const { QueryCommand, ScanCommand } = require('@aws-sdk/lib-dynamodb');
const { docClient, TABLES } = require('../../lib/dynamoClient');
const { requireAuth } = require('../../lib/auth');
const { isValidAcademicLevel, normalizeAcademicLevel } = require('../../lib/academicLevels');
const { ok, handleError } = require('../../lib/response');

exports.handler = async (event) => {
  try {
    const user = requireAuth(event);
    const query = event.queryStringParameters || {};
    const filterLevel =
      query.academicLevel && isValidAcademicLevel(query.academicLevel)
        ? normalizeAcademicLevel(query.academicLevel)
        : null;
    const filterYear = query.universityYear ? String(query.universityYear).trim() : null;
    const filterDept = query.department ? String(query.department).trim() : null;
    const filterCourse = query.course ? String(query.course).trim() : null;

    let result;
    if (user.role === 'admin') {
      result = await docClient.send(new ScanCommand({ TableName: TABLES.EXAMS }));
    } else if (user.role === 'instructor') {
      result = await docClient.send(
        new QueryCommand({
          TableName: TABLES.EXAMS,
          IndexName: 'CreatorIndex',
          KeyConditionExpression: 'createdBy = :uid',
          ExpressionAttributeValues: { ':uid': user.userId },
        })
      );
    } else {
      result = await docClient.send(
        new ScanCommand({
          TableName: TABLES.EXAMS,
          FilterExpression: '#status = :published',
          ExpressionAttributeNames: { '#status': 'status' },
          ExpressionAttributeValues: { ':published': 'published' },
        })
      );
    }

    const canSeeSecret = user.role === 'instructor' || user.role === 'admin';
    const exams = (result.Items || [])
      .map((item) => {
        const sanitized = {
          ...item,
          academicLevel: item.academicLevel || 'university',
          subject: item.subject || '',
          difficulty: item.difficulty || 'Intermediate',
          universityYear: item.universityYear || null,
          department: item.department || null,
          course: item.course || null,
          requiresAccessCode: Boolean(item.accessCode),
        };
        if (!canSeeSecret) {
          delete sanitized.accessCode;
        }
        return sanitized;
      })
      .filter((item) => (!filterLevel ? true : item.academicLevel === filterLevel))
      .filter((item) => (!filterYear ? true : item.universityYear === filterYear))
      .filter((item) => (!filterDept ? true : item.department === filterDept))
      .filter((item) => (!filterCourse ? true : item.course === filterCourse))
      .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));

    return ok({ exams });
  } catch (err) {
    return handleError(err);
  }
};
