// Base URL of the API. Empty in development (Vite proxies /api), or set
// VITE_API_URL when the frontend is served from a different host.
const API_BASE = import.meta.env.VITE_API_URL || '';

const SERVER_UNREACHABLE = 'Cannot reach the server. Is the API running?';

// Error thrown for any failed request. `details` holds per-field validation
// messages from the server, e.g. { company: 'Company is required' }.
export class RequestError extends Error {
  constructor(message, status, details = {}) {
    super(message);
    this.status = status;
    this.details = details;
  }
}

export async function request(path, { method = 'GET', body, signal } = {}) {
  let response;
  try {
    response = await fetch(`${API_BASE}${path}`, {
      method,
      signal,
      headers: body ? { 'Content-Type': 'application/json' } : undefined,
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch (err) {
    if (err.name === 'AbortError') throw err;
    throw new RequestError(SERVER_UNREACHABLE, 0);
  }

  if (response.status === 204) return null;

  // The server always answers with JSON; a proxy error page may not be.
  const payload = await response.json().catch(() => null);

  if (!response.ok) {
    const error = payload?.error;
    // A 5xx without our JSON error shape comes from a proxy or gateway in
    // front of the API (e.g. Vite's dev proxy when the API is stopped).
    if (!error && response.status >= 500) {
      throw new RequestError(SERVER_UNREACHABLE, response.status);
    }
    throw new RequestError(
      error?.message || `Request failed (${response.status})`,
      response.status,
      error?.details
    );
  }

  return payload;
}
