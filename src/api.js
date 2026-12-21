import {refreshReminders} from './reminderEvents.js';

// Relative requests work through both Vite's development proxy and the Laragon Nginx proxy.
const configuredApiUrl = import.meta.env.VITE_API_URL?.trim();
const API_URL = configuredApiUrl ? configuredApiUrl.replace(/\/$/, '') : '/api';

export async function api(path, { token, method = 'GET', body, formData = false } = {}) {
  let response;
  try { response = await fetch(`${API_URL}${path}`, {
    method,
    headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}), ...(body && !formData ? { 'Content-Type': 'application/json' } : {}) },
    body: body ? (formData ? body : JSON.stringify(body)) : undefined
  }); } catch { throw new Error('Cannot reach EduPath. Check your connection and that the frontend and API are running.'); }
  if(response.ok&&method!=='GET'&&/^\/student\/(academic-results(?:\/|$)|assessments\/[^/]+\/submit$|course-recommendations\/(generate|save)$|roadmaps$)/.test(path)){
    refreshReminders();
  }
  if (response.status === 204) return null;
  const type = response.headers.get('content-type') || '';
  const data = type.includes('application/json') ? await response.json() : await response.blob();
  if (!response.ok) {
    const error = new Error(data?.message || (response.status === 502 ? 'The API is offline. Start npm run dev and try again.' : `Request failed (${response.status}). Please try again.`));
    error.status = response.status;
    error.code = data?.code;
    error.fields = data?.errors?.fieldErrors;
    if (response.status === 401 && token && !path.startsWith('/auth/password')) window.dispatchEvent(new Event('edupath-session-expired'));
    throw error;
  }
  return data;
}

export const getToken = () => sessionStorage.getItem('edupath-token') || localStorage.getItem('edupath-token');
