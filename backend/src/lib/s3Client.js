require("dotenv").config();
const {
  S3Client,
  PutObjectCommand,
  GetObjectCommand,
  HeadObjectCommand,
  DeleteObjectCommand,
  ListObjectsV2Command,
} = require("@aws-sdk/client-s3");
const { getSignedUrl } = require("@aws-sdk/s3-request-presigner");

const s3Config = {
  region: process.env.AWS_REGION || "eu-north-1",
  requestChecksumCalculation: "WHEN_REQUIRED",
};

const useLocalStack = process.env.USE_LOCALSTACK === "true";

if (useLocalStack) {
  s3Config.endpoint =
    process.env.AWS_ENDPOINT_URL || "http://localhost:4566";
  s3Config.forcePathStyle = true;
  s3Config.credentials = {
    accessKeyId: process.env.AWS_ACCESS_KEY_ID || "test",
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY || "test",
    ...(process.env.AWS_SESSION_TOKEN
      ? { sessionToken: process.env.AWS_SESSION_TOKEN }
      : {}),
  };
}

const s3Client = new S3Client(s3Config);
const S3_BUCKET_NAME = process.env.S3_BUCKET_NAME || "online-exam-assets-local";

/**
 * Generates a presigned PUT URL so the client can upload directly to S3.
 */
async function createPresignedUploadUrl(
  key,
  contentType = "application/octet-stream",
  expiresIn = 300,
) {
  const command = new PutObjectCommand({
    Bucket: S3_BUCKET_NAME,
    Key: key,
    ContentType: contentType,
  });
  return getSignedUrl(s3Client, command, { expiresIn });
}

/**
 * Generates a presigned GET URL for viewing images or downloading S3 reports.
 */
async function createPresignedDownloadUrl(key, expiresIn = 900) {
  if (!key) return null;
  const command = new GetObjectCommand({
    Bucket: S3_BUCKET_NAME,
    Key: key,
  });
  return getSignedUrl(s3Client, command, { expiresIn });
}

/**
 * Stores a JSON document (e.g., exam result report) directly in S3.
 */
async function putJsonObject(key, payload) {
  const command = new PutObjectCommand({
    Bucket: S3_BUCKET_NAME,
    Key: key,
    Body: JSON.stringify(payload, null, 2),
    ContentType: "application/json",
  });
  await s3Client.send(command);
  return key;
}

/**
 * Stores a binary buffer (base64-decoded upload) directly in S3.
 */
async function putBinaryObject(
  key,
  buffer,
  contentType = "application/octet-stream",
) {
  const command = new PutObjectCommand({
    Bucket: S3_BUCKET_NAME,
    Key: key,
    Body: buffer,
    ContentType: contentType,
  });
  await s3Client.send(command);
  return key;
}

/**
 * Checks object metadata in S3.
 */
async function headObject(bucket, key) {
  const command = new HeadObjectCommand({
    Bucket: bucket || S3_BUCKET_NAME,
    Key: key,
  });
  return s3Client.send(command);
}

/**
 * Reads and parses a JSON object from S3.
 */
async function getJsonObject(bucket, key) {
  const command = new GetObjectCommand({
    Bucket: bucket || S3_BUCKET_NAME,
    Key: key,
  });
  const res = await s3Client.send(command);
  const rawText = await res.Body.transformToString();
  return JSON.parse(rawText);
}

/**
 * Deletes an object from S3 (ignores missing keys).
 */
async function deleteObject(key) {
  if (!key) return;
  const command = new DeleteObjectCommand({
    Bucket: S3_BUCKET_NAME,
    Key: key,
  });
  await s3Client.send(command);
}

/**
 * Returns object count and total bytes stored in the S3 bucket.
 */
async function listBucketStats() {
  const command = new ListObjectsV2Command({
    Bucket: S3_BUCKET_NAME,
  });
  const res = await s3Client.send(command);
  const contents = res.Contents || [];
  const totalBytes = contents.reduce(
    (sum, obj) => sum + Number(obj.Size || 0),
    0,
  );
  const recentObjects = [...contents]
    .sort((a, b) => new Date(b.LastModified) - new Date(a.LastModified))
    .slice(0, 10)
    .map((obj) => ({
      key: obj.Key,
      size: obj.Size,
      lastModified: obj.LastModified,
    }));

  return {
    bucket: S3_BUCKET_NAME,
    objectCount: contents.length,
    totalBytes,
    recentObjects,
  };
}

module.exports = {
  s3Client,
  S3_BUCKET_NAME,
  createPresignedUploadUrl,
  createPresignedDownloadUrl,
  putJsonObject,
  putBinaryObject,
  getJsonObject,
  headObject,
  deleteObject,
  listBucketStats,
};
