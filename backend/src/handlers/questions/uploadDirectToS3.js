const { v4: uuidv4 } = require('uuid');
const { requireAuth } = require('../../lib/auth');
const {
  S3_BUCKET_NAME,
  putBinaryObject,
  createPresignedDownloadUrl,
} = require('../../lib/s3Client');
const { ok, badRequest, forbidden, handleError, parseBody } = require('../../lib/response');

exports.handler = async (event) => {
  try {
    const user = requireAuth(event);
    const body = parseBody(event);

    const filename = String(body.filename || '').trim();
    const contentType = String(body.contentType || 'application/octet-stream').trim();
    const purpose = String(body.purpose || 'profile-avatar').trim();
    const referenceId = String(body.referenceId || 'general').trim();
    const base64Data = String(body.base64Data || '').trim();

    if (!filename || !base64Data) {
      return badRequest('filename and base64Data are required.');
    }
    if (
      (purpose === 'question-media' || purpose === 'question-import') &&
      !['instructor', 'admin'].includes(user.role)
    ) {
      return forbidden('Only instructors or admins can upload question assets or import files.');
    }

    const cleanBase64 = base64Data.includes(',') ? base64Data.split(',')[1] : base64Data;
    const buffer = Buffer.from(cleanBase64, 'base64');
    if (buffer.length === 0) {
      return badRequest('Uploaded file is empty.');
    }

    const safeFilename = filename.replace(/[^a-zA-Z0-9._-]/g, '_');
    const folderMap = {
      'answer-sheet': 'submissions',
      'question-import': 'imports',
      'question-media': 'questions',
      'profile-avatar': 'avatars',
    };
    const folder = folderMap[purpose] || 'uploads';
    const ownerRef = purpose === 'profile-avatar' ? user.userId : referenceId;
    const s3Key = `${folder}/${ownerRef}/${uuidv4()}-${safeFilename}`;

    await putBinaryObject(s3Key, buffer, contentType);
    const previewUrl = await createPresignedDownloadUrl(s3Key).catch(() => null);

    return ok({
      s3Key,
      bucket: S3_BUCKET_NAME,
      previewUrl,
    });
  } catch (err) {
    return handleError(err);
  }
};
