const { v4: uuidv4 } = require('uuid');
const { requireAuth } = require('../../lib/auth');
const { S3_BUCKET_NAME, createPresignedUploadUrl } = require('../../lib/s3Client');
const { ok, badRequest, forbidden, handleError, parseBody } = require('../../lib/response');

exports.handler = async (event) => {
  try {
    const user = requireAuth(event);
    const body = parseBody(event);

    const filename = String(body.filename || '').trim();
    const contentType = String(body.contentType || 'application/octet-stream').trim();
    const purpose = String(body.purpose || 'question-media').trim();
    const referenceId = String(body.referenceId || 'general').trim();

    if (!filename) {
      return badRequest('filename is required.');
    }
    if (
      (purpose === 'question-media' || purpose === 'question-import') &&
      !['instructor', 'admin'].includes(user.role)
    ) {
      return forbidden('Only instructors or admins can upload question assets or import files.');
    }

    const safeFilename = filename.replace(/[^a-zA-Z0-9._-]/g, '_');
    const folderMap = {
      'answer-sheet': 'submissions',
      'question-import': 'imports',
      'question-media': 'questions',
      'profile-avatar': 'avatars',
    };
    const folder = folderMap[purpose] || 'questions';
    const ownerRef = purpose === 'profile-avatar' ? user.userId : referenceId;
    const s3Key = `${folder}/${ownerRef}/${uuidv4()}-${safeFilename}`;

    const uploadUrl = await createPresignedUploadUrl(s3Key, contentType);

    return ok({
      uploadUrl,
      s3Key,
      bucket: S3_BUCKET_NAME,
    });
  } catch (err) {
    return handleError(err);
  }
};
