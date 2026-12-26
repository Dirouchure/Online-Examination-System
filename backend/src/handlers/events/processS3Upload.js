const { headObject } = require('../../lib/s3Client');
const { importQuestionsFromS3 } = require('../../lib/questionImporter');

/**
 * Event-driven AWS Lambda triggered by Amazon S3 ObjectCreated events.
 * Validates uploaded assets and automatically bulk-imports questions uploaded under imports/{examId}/.
 */
exports.handler = async (event) => {
  const records = event.Records || [];
  const processed = [];

  for (const record of records) {
    const bucket = record.s3 && record.s3.bucket && record.s3.bucket.name;
    const rawKey = record.s3 && record.s3.object && record.s3.object.key;
    if (!bucket || !rawKey) continue;

    const key = decodeURIComponent(rawKey.replace(/\+/g, ' '));
    const metadata = await headObject(bucket, key);

    let importSummary = null;
    if (key.startsWith('imports/') && key.endsWith('.json')) {
      const parts = key.split('/');
      const examId = parts[1];
      if (examId) {
        importSummary = await importQuestionsFromS3({ bucket, s3Key: key, examId });
      }
    }

    console.log(
      JSON.stringify({
        event: importSummary ? 'S3_QUESTIONS_IMPORTED' : 'S3_ASSET_VERIFIED',
        bucket,
        key,
        contentType: metadata.ContentType,
        contentLength: metadata.ContentLength,
        importedCount: importSummary ? importSummary.importedCount : 0,
      })
    );

    processed.push({
      bucket,
      key,
      contentType: metadata.ContentType,
      size: metadata.ContentLength,
      importSummary,
    });
  }

  return {
    statusCode: 200,
    processedCount: processed.length,
    processed,
  };
};
