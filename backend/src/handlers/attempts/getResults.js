const { QueryCommand, ScanCommand } = require('@aws-sdk/lib-dynamodb');
const { docClient, TABLES } = require('../../lib/dynamoClient');
const { requireAuth } = require('../../lib/auth');
const { createPresignedDownloadUrl } = require('../../lib/s3Client');
const { ok, handleError } = require('../../lib/response');

exports.handler = async (event) => {
  try {
    const user = requireAuth(event);
    const query = event.queryStringParameters || {};
    let attempts = [];

    if (user.role === 'student') {
      const res = await docClient.send(
        new QueryCommand({
          TableName: TABLES.ATTEMPTS,
          IndexName: 'StudentIndex',
          KeyConditionExpression: 'studentId = :sid',
          ExpressionAttributeValues: { ':sid': user.userId },
        })
      );
      attempts = res.Items || [];
    } else if (query.examId) {
      const res = await docClient.send(
        new QueryCommand({
          TableName: TABLES.ATTEMPTS,
          IndexName: 'ExamIndex',
          KeyConditionExpression: 'examId = :eid',
          ExpressionAttributeValues: { ':eid': query.examId },
        })
      );
      attempts = res.Items || [];
    } else if (user.role === 'admin') {
      const res = await docClient.send(new ScanCommand({ TableName: TABLES.ATTEMPTS }));
      attempts = res.Items || [];
    } else {
      const examsRes = await docClient.send(
        new QueryCommand({
          TableName: TABLES.EXAMS,
          IndexName: 'CreatorIndex',
          KeyConditionExpression: 'createdBy = :uid',
          ExpressionAttributeValues: { ':uid': user.userId },
        })
      );
      const instructorExams = examsRes.Items || [];
      const perExamAttempts = await Promise.all(
        instructorExams.map((exam) =>
          docClient.send(
            new QueryCommand({
              TableName: TABLES.ATTEMPTS,
              IndexName: 'ExamIndex',
              KeyConditionExpression: 'examId = :eid',
              ExpressionAttributeValues: { ':eid': exam.examId },
            })
          )
        )
      );
      attempts = perExamAttempts.flatMap((r) => r.Items || []);
    }

    const enriched = await Promise.all(
      attempts
        .sort((a, b) => String(b.startedAt).localeCompare(String(a.startedAt)))
        .map(async (item) => ({
          ...item,
          reportUrl: item.reportS3Key
            ? await createPresignedDownloadUrl(item.reportS3Key)
            : null,
          attachmentUrl: item.attachmentS3Key
            ? await createPresignedDownloadUrl(item.attachmentS3Key)
            : null,
        }))
    );

    return ok({ results: enriched });
  } catch (err) {
    return handleError(err);
  }
};
