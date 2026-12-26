const CORS_HEADERS = {
  'Content-Type': 'application/json',
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'Content-Type,Authorization',
  'Access-Control-Allow-Methods': 'GET,POST,PUT,DELETE,OPTIONS',
};

function json(statusCode, body) {
  return {
    statusCode,
    headers: CORS_HEADERS,
    body: JSON.stringify(body),
  };
}

function ok(data) {
  return json(200, data);
}

function created(data) {
  return json(201, data);
}

function badRequest(message) {
  return json(400, { error: message });
}

function unauthorized(message = 'Unauthorized') {
  return json(401, { error: message });
}

function forbidden(message = 'Forbidden') {
  return json(403, { error: message });
}

function notFound(message = 'Resource not found') {
  return json(404, { error: message });
}

function conflict(message = 'Resource conflict') {
  return json(409, { error: message });
}

function serviceUnavailable(message = 'Service unavailable') {
  return json(503, { error: message });
}

function handleError(err) {
  if (err && err.statusCode === 401) return unauthorized(err.message);
  if (err && err.statusCode === 403) return forbidden(err.message);
  if (err && err.statusCode === 400) return badRequest(err.message);
  if (err && (err.code === 'ECONNREFUSED' || err.code === 'ETIMEDOUT')) {
    console.error('Database connection error:', err.message);
    return json(503, {
      error:
        'Database (DynamoDB / LocalStack on port 4566) is not reachable. Please restart Docker Desktop and run LocalStack.',
    });
  }
  console.error('Lambda error:', err);
  return json(500, { error: 'Internal server error' });
}

function parseBody(event) {
  if (!event.body) return {};
  if (typeof event.body === 'object') return event.body;
  try {
    return JSON.parse(event.body);
  } catch {
    const err = new Error('Invalid JSON request body');
    err.statusCode = 400;
    throw err;
  }
}

module.exports = {
  ok,
  created,
  badRequest,
  unauthorized,
  forbidden,
  notFound,
  conflict,
  serviceUnavailable,
  handleError,
  parseBody,
};
