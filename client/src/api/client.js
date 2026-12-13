/** Thin fetch wrapper: adds the auth token, parses JSON and normalises errors. */
const BASE_URL = import.meta.env.VITE_API_URL ?? '/api';
const TOKEN_KEY = 'spendwise_token';

export const tokenStore = {
  get: () => localStorage.getItem(TOKEN_KEY),
  set: (token) => localStorage.setItem(TOKEN_KEY, token),
  clear: () => localStorage.removeItem(TOKEN_KEY),
};

export class ApiError extends Error {
  constructor(status, message, details = []) {
    super(message);
    this.status = status;
    this.details = details;
  }

  /** { fieldName: message } for showing errors next to form inputs. */
  get fieldErrors() {
    return Object.fromEntries(this.details.map((d) => [d.field, d.message]));
  }
}

let onUnauthorized = () => {};
export const setUnauthorizedHandler = (fn) => {
  onUnauthorized = fn;
};

async function request(path, { method = 'GET', body, query } = {}) {
  const url = new URL(BASE_URL + path, window.location.origin);
  Object.entries(query ?? {}).forEach(([k, v]) => {
    if (v !== undefined && v !== '' && v !== null) url.searchParams.set(k, v);
  });

  const headers = {};
  const token = tokenStore.get();
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body !== undefined) headers['Content-Type'] = 'application/json';

  let res;
  try {
    res = await fetch(url, { method, headers, body: body && JSON.stringify(body) });
  } catch {
    throw new ApiError(0, 'Cannot reach the server. Is the API running?');
  }

  if (res.status === 204) return null;
  const data = await res.json().catch(() => null);

  // The dev proxy (or a load balancer) answers 5xx with no JSON body when the API is down.
  if (!res.ok && !data && res.status >= 500) {
    throw new ApiError(res.status, 'Cannot reach the server. Is the API running?');
  }

  if (!res.ok) {
    // An expired/invalid token on an authenticated call logs the user out.
    if (res.status === 401 && token) onUnauthorized();
    throw new ApiError(
      res.status,
      data?.error?.message ?? `Request failed (${res.status})`,
      data?.error?.details
    );
  }
  return data;
}

export const api = {
  register: (body) => request('/auth/register', { method: 'POST', body }),
  login: (body) => request('/auth/login', { method: 'POST', body }),
  me: () => request('/auth/me'),

  categories: () => request('/expenses/categories'),
  listExpenses: (query) => request('/expenses', { query }),
  summary: (month) => request('/expenses/summary', { query: { month } }),
  createExpense: (body) => request('/expenses', { method: 'POST', body }),
  updateExpense: (id, body) => request(`/expenses/${id}`, { method: 'PATCH', body }),
  deleteExpense: (id) => request(`/expenses/${id}`, { method: 'DELETE' }),
};
