import { request } from './client';

const BASE = '/api/applications';

export function fetchApplications(query, signal) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    // Skip empty values so the URL only carries filters that are in use.
    if (value !== '' && value !== undefined && value !== null && value !== false) {
      params.set(key, String(value));
    }
  }
  return request(`${BASE}?${params}`, { signal });
}

export function fetchStats(signal) {
  return request(`${BASE}/stats`, { signal }).then((res) => res.data);
}

export function createApplication(data) {
  return request(BASE, { method: 'POST', body: data }).then((res) => res.data);
}

export function updateApplication(id, data) {
  return request(`${BASE}/${id}`, { method: 'PATCH', body: data }).then((res) => res.data);
}

export function deleteApplication(id) {
  return request(`${BASE}/${id}`, { method: 'DELETE' });
}
