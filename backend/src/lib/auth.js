require('dotenv').config();
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');

const JWT_SECRET = process.env.JWT_SECRET || 'dev-super-secret-jwt-key-change-in-prod';
const TOKEN_EXPIRY = '12h';

async function hashPassword(plainPassword) {
  return bcrypt.hash(plainPassword, 10);
}

async function verifyPassword(plainPassword, passwordHash) {
  return bcrypt.compare(plainPassword, passwordHash);
}

function signToken(user) {
  return jwt.sign(
    {
      userId: user.userId,
      email: user.email,
      name: user.name,
      role: user.role,
      academicLevel: user.academicLevel || null,
    },
    JWT_SECRET,
    { expiresIn: TOKEN_EXPIRY }
  );
}

function extractBearerToken(event) {
  const headers = event.headers || {};
  const authHeader = headers.authorization || headers.Authorization || '';
  if (!authHeader.startsWith('Bearer ')) {
    return null;
  }
  return authHeader.slice(7).trim();
}

/**
 * Verifies the JWT from the API Gateway event and optionally checks role.
 * Throws an error with `statusCode` (401 or 403) when unauthorized.
 */
function requireAuth(event, allowedRoles = null) {
  const token = extractBearerToken(event);
  if (!token) {
    const err = new Error('Missing or invalid Authorization header');
    err.statusCode = 401;
    throw err;
  }

  let decoded;
  try {
    decoded = jwt.verify(token, JWT_SECRET);
  } catch {
    const err = new Error('Invalid or expired authentication token');
    err.statusCode = 401;
    throw err;
  }

  if (allowedRoles) {
    const roles = Array.isArray(allowedRoles) ? allowedRoles : [allowedRoles];
    if (!roles.includes(decoded.role)) {
      const err = new Error(`Access denied. Required role: ${roles.join(' or ')}`);
      err.statusCode = 403;
      throw err;
    }
  }

  return decoded;
}

module.exports = {
  hashPassword,
  verifyPassword,
  signToken,
  requireAuth,
};
