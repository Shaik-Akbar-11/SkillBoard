export class ApiError extends Error {
  constructor(message, status = 0) { super(message); this.name = 'ApiError'; this.status = status; }
}
export async function request(path, { method = 'GET', body, token, fetcher = globalThis.fetch, baseUrl = import.meta.env?.VITE_API_URL || '/api/v1', timeoutMs = 15000 } = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const isFormData = typeof FormData !== 'undefined' && body instanceof FormData;
    const headers = { Accept: 'application/json' };
    if (method !== 'GET') headers['X-SkillBoard-Request'] = '1';
    if (body !== undefined && !isFormData) headers['Content-Type'] = 'application/json';
    if (token) headers.Authorization = 'Bearer ' + token;
    const res = await fetcher(baseUrl.replace(/\/$/, '') + path, {
      method,
      credentials: 'include',
      headers,
      signal: controller.signal,
      ...(body !== undefined && { body: isFormData ? body : JSON.stringify(body) }),
    });
    if (res.status === 204) return null;
    let result;
    try { result = await res.json(); } catch { result = null; }
    if (!res.ok) throw new ApiError(result?.message || 'Request failed. Please try again.', res.status);
    if (!result || typeof result !== 'object') throw new ApiError('Invalid server response.');
    return result;
  } catch (error) {
    if (error instanceof ApiError) throw error;
    throw new ApiError('Cannot reach SkillBoard. Check your connection and try again.');
  } finally { clearTimeout(timer); }
}
const path = '/auth';
let queue = Promise.resolve();
function serialized(operation) {
  const run = () => globalThis.navigator?.locks?.request ? navigator.locks.request('skillboard-session', operation) : operation();
  const result = queue.then(run, run);
  queue = result.catch(() => {});
  return result;
}
let pendingRefresh;
export const authApi = {
  login: body => serialized(() => request(path + '/login', { method:'POST', body })),
  register: body => request(path + '/register', { method:'POST', body }),
  refresh: () => {
    if (!pendingRefresh) pendingRefresh = serialized(() => request(path + '/refresh', { method:'POST' })).finally(() => { pendingRefresh = undefined; });
    return pendingRefresh;
  },
  logout: token => serialized(() => request(path + '/logout', { method:'POST', token })),
  me: token => request(path + '/me', { token }),
  changePassword: (body, token) => serialized(() => request(path + '/change-password', { method:'POST', body, token })),
};
