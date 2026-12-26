require('dotenv').config();
const {
  CreateTableCommand,
  ListTablesCommand,
  waitUntilTableExists,
} = require('@aws-sdk/client-dynamodb');
const {
  CreateBucketCommand,
  HeadBucketCommand,
  PutBucketCorsCommand,
} = require('@aws-sdk/client-s3');
const { rawDynamoClient, TABLES } = require('../lib/dynamoClient');
const { s3Client, S3_BUCKET_NAME } = require('../lib/s3Client');

const TABLE_DEFINITIONS = [
  {
    TableName: TABLES.USERS,
    BillingMode: 'PAY_PER_REQUEST',
    AttributeDefinitions: [
      { AttributeName: 'userId', AttributeType: 'S' },
      { AttributeName: 'email', AttributeType: 'S' },
    ],
    KeySchema: [{ AttributeName: 'userId', KeyType: 'HASH' }],
    GlobalSecondaryIndexes: [
      {
        IndexName: 'EmailIndex',
        KeySchema: [{ AttributeName: 'email', KeyType: 'HASH' }],
        Projection: { ProjectionType: 'ALL' },
      },
    ],
  },
  {
    TableName: TABLES.EXAMS,
    BillingMode: 'PAY_PER_REQUEST',
    AttributeDefinitions: [
      { AttributeName: 'examId', AttributeType: 'S' },
      { AttributeName: 'createdBy', AttributeType: 'S' },
    ],
    KeySchema: [{ AttributeName: 'examId', KeyType: 'HASH' }],
    GlobalSecondaryIndexes: [
      {
        IndexName: 'CreatorIndex',
        KeySchema: [{ AttributeName: 'createdBy', KeyType: 'HASH' }],
        Projection: { ProjectionType: 'ALL' },
      },
    ],
  },
  {
    TableName: TABLES.QUESTIONS,
    BillingMode: 'PAY_PER_REQUEST',
    AttributeDefinitions: [
      { AttributeName: 'examId', AttributeType: 'S' },
      { AttributeName: 'questionId', AttributeType: 'S' },
    ],
    KeySchema: [
      { AttributeName: 'examId', KeyType: 'HASH' },
      { AttributeName: 'questionId', KeyType: 'RANGE' },
    ],
  },
  {
    TableName: TABLES.ATTEMPTS,
    BillingMode: 'PAY_PER_REQUEST',
    AttributeDefinitions: [
      { AttributeName: 'attemptId', AttributeType: 'S' },
      { AttributeName: 'studentId', AttributeType: 'S' },
      { AttributeName: 'examId', AttributeType: 'S' },
    ],
    KeySchema: [{ AttributeName: 'attemptId', KeyType: 'HASH' }],
    GlobalSecondaryIndexes: [
      {
        IndexName: 'StudentIndex',
        KeySchema: [{ AttributeName: 'studentId', KeyType: 'HASH' }],
        Projection: { ProjectionType: 'ALL' },
      },
      {
        IndexName: 'ExamIndex',
        KeySchema: [{ AttributeName: 'examId', KeyType: 'HASH' }],
        Projection: { ProjectionType: 'ALL' },
      },
    ],
  },
  {
    TableName: TABLES.AUDIT_LOGS,
    BillingMode: 'PAY_PER_REQUEST',
    AttributeDefinitions: [
      { AttributeName: 'entityId', AttributeType: 'S' },
      { AttributeName: 'eventKey', AttributeType: 'S' },
      { AttributeName: 'actorId', AttributeType: 'S' },
    ],
    KeySchema: [
      { AttributeName: 'entityId', KeyType: 'HASH' },
      { AttributeName: 'eventKey', KeyType: 'RANGE' },
    ],
    GlobalSecondaryIndexes: [
      {
        IndexName: 'ActorIndex',
        KeySchema: [
          { AttributeName: 'actorId', KeyType: 'HASH' },
          { AttributeName: 'eventKey', KeyType: 'RANGE' },
        ],
        Projection: { ProjectionType: 'ALL' },
      },
    ],
  },
];

async function ensureDynamoTables() {
  const { TableNames = [] } = await rawDynamoClient.send(new ListTablesCommand({}));

  for (const def of TABLE_DEFINITIONS) {
    if (TableNames.includes(def.TableName)) {
      console.log(`DynamoDB table already exists: ${def.TableName}`);
      continue;
    }

    await rawDynamoClient.send(new CreateTableCommand(def));
    await waitUntilTableExists(
      { client: rawDynamoClient, maxWaitTime: 30 },
      { TableName: def.TableName }
    );
    console.log(`Created DynamoDB table: ${def.TableName}`);
  }
}

async function ensureS3Bucket() {
  try {
    await s3Client.send(new HeadBucketCommand({ Bucket: S3_BUCKET_NAME }));
    console.log(`S3 bucket already exists: ${S3_BUCKET_NAME}`);
  } catch {
    await s3Client.send(new CreateBucketCommand({ Bucket: S3_BUCKET_NAME }));
    console.log(`Created S3 bucket: ${S3_BUCKET_NAME}`);
  }

  await s3Client.send(
    new PutBucketCorsCommand({
      Bucket: S3_BUCKET_NAME,
      CORSConfiguration: {
        CORSRules: [
          {
            AllowedHeaders: ['*'],
            AllowedMethods: ['GET', 'PUT', 'POST', 'HEAD'],
            AllowedOrigins: ['*'],
            MaxAgeSeconds: 3600,
          },
        ],
      },
    })
  );
  console.log(`Configured CORS on S3 bucket: ${S3_BUCKET_NAME}`);
}

async function main() {
  await ensureDynamoTables();
  await ensureS3Bucket();
  console.log('Database and S3 initialization complete.');
}

main().catch((err) => {
  console.error('Failed to initialize tables/bucket:', err);
  process.exit(1);
});
