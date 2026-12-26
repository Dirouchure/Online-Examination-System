const API_BASE_URL = (import.meta.env.VITE_API_URL || 'http://localhost:4000').replace(/\/$/, '');

const TOKEN_STORAGE_KEY = 'cloudexam_token';

export function getStoredToken() {
  return localStorage.getItem(TOKEN_STORAGE_KEY);
}

export function setStoredToken(token) {
  if (token) {
    localStorage.setItem(TOKEN_STORAGE_KEY, token);
  } else {
    localStorage.removeItem(TOKEN_STORAGE_KEY);
  }
}

async function request(path, options = {}) {
  const token = getStoredToken();
  const headers = {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(options.headers || {}),
  };

  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...options,
    headers,
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data.error || `Request failed (${response.status})`);
  }
  return data;
}

export const authApi = {
  register: (payload) => request('/auth/register', { method: 'POST', body: JSON.stringify(payload) }),
  login: (payload) => request('/auth/login', { method: 'POST', body: JSON.stringify(payload) }),
  me: () => request('/auth/me'),
  updateProfile: (payload) =>
    request('/auth/profile', { method: 'PUT', body: JSON.stringify(payload) }),
  changePassword: (payload) =>
    request('/auth/password', { method: 'PUT', body: JSON.stringify(payload) }),
  requestPasswordReset: (payload) =>
    request('/auth/forgot-password/request', { method: 'POST', body: JSON.stringify(payload) }),
  resetPassword: (payload) =>
    request('/auth/forgot-password/reset', { method: 'POST', body: JSON.stringify(payload) }),
};

export const examsApi = {
  list: (academicLevel) =>
    request(
      academicLevel && academicLevel !== 'all'
        ? `/exams?academicLevel=${encodeURIComponent(academicLevel)}`
        : '/exams'
    ),
  get: (examId) => request(`/exams/${examId}`),
  create: (payload) => request('/exams', { method: 'POST', body: JSON.stringify(payload) }),
  update: (examId, payload) =>
    request(`/exams/${examId}`, { method: 'PUT', body: JSON.stringify(payload) }),
  remove: (examId) => request(`/exams/${examId}`, { method: 'DELETE' }),
  analytics: (examId) => request(`/exams/${examId}/analytics`),
  leaderboard: (examId) => request(`/exams/${examId}/leaderboard`),
};

export const questionsApi = {
  add: (examId, payload) =>
    request(`/exams/${examId}/questions`, { method: 'POST', body: JSON.stringify(payload) }),
  update: (examId, questionId, payload) =>
    request(`/exams/${examId}/questions/${questionId}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
  remove: (examId, questionId) =>
    request(`/exams/${examId}/questions/${questionId}`, { method: 'DELETE' }),
  importFromS3: (examId, s3Key) =>
    request(`/exams/${examId}/import`, { method: 'POST', body: JSON.stringify({ s3Key }) }),
};

export const uploadsApi = {
  getPresignedUrl: (payload) =>
    request('/uploads/presign', { method: 'POST', body: JSON.stringify(payload) }),

  async uploadToS3(file, purpose = 'question-media', referenceId = 'general') {
    const { uploadUrl, s3Key, bucket } = await uploadsApi.getPresignedUrl({
      filename: file.name,
      contentType: file.type || 'application/octet-stream',
      purpose,
      referenceId,
    });

    const putRes = await fetch(uploadUrl, {
      method: 'PUT',
      headers: { 'Content-Type': file.type || 'application/octet-stream' },
      body: file,
    });

    if (!putRes.ok) {
      throw new Error('Failed to upload file directly to S3.');
    }

    return { s3Key, bucket };
  },
};

export const attemptsApi = {
  start: (examId, accessCode) =>
    request(`/exams/${examId}/start`, {
      method: 'POST',
      body: JSON.stringify(accessCode ? { accessCode } : {}),
    }),
  saveProgress: (attemptId, payload) =>
    request(`/attempts/${attemptId}/save`, { method: 'PUT', body: JSON.stringify(payload) }),
  submit: (attemptId, payload) =>
    request(`/attempts/${attemptId}/submit`, { method: 'POST', body: JSON.stringify(payload) }),
  listResults: (examId) =>
    request(examId ? `/results?examId=${encodeURIComponent(examId)}` : '/results'),
  getResultDetail: (attemptId) => request(`/results/${attemptId}`),
};

export const adminApi = {
  overview: () => request('/admin/overview'),
  listUsers: () => request('/admin/users'),
  createUser: (payload) => request('/admin/users', { method: 'POST', body: JSON.stringify(payload) }),
  updateUser: (userId, payload) =>
    request(`/admin/users/${userId}`, { method: 'PUT', body: JSON.stringify(payload) }),
  deleteUser: (userId) => request(`/admin/users/${userId}`, { method: 'DELETE' }),
  listAuditLogs: (entityId) =>
    request(entityId ? `/audit-logs?entityId=${encodeURIComponent(entityId)}` : '/audit-logs'),
};

export const instructorApi = {
  listStudents: () => request('/instructor/students'),
  updateStudent: (userId, payload) =>
    request(`/instructor/students/${userId}`, { method: 'PUT', body: JSON.stringify(payload) }),
};
