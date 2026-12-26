const { ScanCommand } = require('@aws-sdk/lib-dynamodb');
const { docClient, TABLES } = require('../../lib/dynamoClient');
const { requireAuth } = require('../../lib/auth');
const { listBucketStats } = require('../../lib/s3Client');
const { ACADEMIC_LEVELS } = require('../../lib/academicLevels');
const { ok, handleError } = require('../../lib/response');

exports.handler = async (event) => {
  try {
    requireAuth(event, 'admin');

    const [usersRes, examsRes, attemptsRes, s3Stats] = await Promise.all([
      docClient.send(new ScanCommand({ TableName: TABLES.USERS })),
      docClient.send(new ScanCommand({ TableName: TABLES.EXAMS })),
      docClient.send(new ScanCommand({ TableName: TABLES.ATTEMPTS })),
      listBucketStats().catch(() => ({
        bucket: process.env.S3_BUCKET_NAME || 'online-exam-assets-local',
        objectCount: 0,
        totalBytes: 0,
        recentObjects: [],
      })),
    ]);

    const users = usersRes.Items || [];
    const exams = examsRes.Items || [];
    const attempts = attemptsRes.Items || [];
    const submitted = attempts.filter((a) => a.status === 'submitted');
    const passedCount = submitted.filter((a) => Boolean(a.passed)).length;

    const byLevel = {};
    ACADEMIC_LEVELS.forEach((lvl) => {
      byLevel[lvl.id] = 0;
    });
    exams.forEach((e) => {
      const lvl = e.academicLevel || 'university';
      byLevel[lvl] = (byLevel[lvl] || 0) + 1;
    });

    return ok({
      overview: {
        users: {
          total: users.length,
          students: users.filter((u) => u.role === 'student').length,
          instructors: users.filter((u) => u.role === 'instructor').length,
          admins: users.filter((u) => u.role === 'admin').length,
          suspended: users.filter((u) => u.active === false).length,
        },
        exams: {
          total: exams.length,
          published: exams.filter((e) => e.status === 'published').length,
          drafts: exams.filter((e) => e.status === 'draft').length,
          byLevel,
        },
        attempts: {
          total: attempts.length,
          submitted: submitted.length,
          inProgress: attempts.length - submitted.length,
          passRate: submitted.length > 0 ? Math.round((passedCount / submitted.length) * 100) : 0,
        },
        storage: s3Stats,
      },
    });
  } catch (err) {
    return handleError(err);
  }
};
