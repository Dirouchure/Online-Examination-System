
require('dotenv').config();

const { DynamoDBClient } = require('@aws-sdk/client-dynamodb');
const { DynamoDBDocumentClient } = require('@aws-sdk/lib-dynamodb');

// AWS region
const region = process.env.AWS_REGION || 'eu-north-1';

// LocalStack is enabled only when explicitly requested.
const useLocalStack = process.env.USE_LOCALSTACK === 'true';

const clientConfig = {
  region,
};

// Local development only
if (useLocalStack) {
  clientConfig.endpoint =
    process.env.AWS_ENDPOINT_URL || 'http://localhost:4566';

  clientConfig.credentials = {
    accessKeyId: process.env.AWS_ACCESS_KEY_ID || 'test',
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY || 'test',
    ...(process.env.AWS_SESSION_TOKEN
      ? { sessionToken: process.env.AWS_SESSION_TOKEN }
      : {}),
  };
}

// Production uses the standard AWS endpoint and AWS SDK credentials.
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
