require('dotenv').config();
const { DynamoDBClient } = require('@aws-sdk/client-dynamodb');
const { DynamoDBDocumentClient } = require('@aws-sdk/lib-dynamodb');

const clientConfig = {
  region: process.env.AWS_REGION || 'us-east-1',
};

if (process.env.AWS_ENDPOINT_URL) {
  clientConfig.endpoint = process.env.AWS_ENDPOINT_URL;
  clientConfig.credentials = {
    accessKeyId: process.env.AWS_ACCESS_KEY_ID || 'test',
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY || 'test',
  };
}

const rawDynamoClient = new DynamoDBClient(clientConfig);

const docClient = DynamoDBDocumentClient.from(rawDynamoClient, {
  marshallOptions: {
    removeUndefinedValues: true,
  },
});

const TABLES = {
  USERS: process.env.USERS_TABLE || 'OnlineExam_Users',
  EXAMS: process.env.EXAMS_TABLE || 'OnlineExam_Exams',
  QUESTIONS: process.env.QUESTIONS_TABLE || 'OnlineExam_Questions',
  ATTEMPTS: process.env.ATTEMPTS_TABLE || 'OnlineExam_Attempts',
  AUDIT_LOGS: process.env.AUDIT_LOGS_TABLE || 'OnlineExam_AuditLogs',
};

module.exports = {
  rawDynamoClient,
  docClient,
  TABLES,
};
