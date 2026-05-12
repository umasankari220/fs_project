const DEFAULT_API_BASE_URL = 'https://fs-project-pjw1.onrender.com';

function normalizeBaseUrl(url) {
  const u = (url || '').trim();
  if (!u) return DEFAULT_API_BASE_URL;
  // People often set VITE_API_URL=http://localhost:5000/api
  // but our calls already include `/api/...`.
  return u.replace(/\/api\/?$/i, '');
}

export const API_BASE_URL = normalizeBaseUrl(import.meta?.env?.VITE_API_URL) || DEFAULT_API_BASE_URL;

export class ApiError extends Error {
  constructor(message, { status, data } = {}) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.data = data;
  }
}

async function readJsonSafe(res) {
  const text = await res.text();
  if (!text) return null;
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

export async function apiRequest(path, { method = 'GET', token, body } = {}) {
  const url = path.startsWith('http') ? path : `${API_BASE_URL}${path}`;

  const headers = {
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };

  let fetchBody = undefined;
  if (body !== undefined) {
    if (body instanceof FormData) {
      fetchBody = body;
    } else {
      headers['Content-Type'] = 'application/json';
      fetchBody = JSON.stringify(body);
    }
  }

  const res = await fetch(url, {
    method,
    headers,
    credentials: 'include',
    body: fetchBody,
  });

  const data = await readJsonSafe(res);

  if (!res.ok) {
    const message =
      (data && typeof data === 'object' && (data.error || data.message)) ||
      `Request failed with ${res.status}`;
    throw new ApiError(message, { status: res.status, data });
  }

  return data;
}

