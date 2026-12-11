/**
 * client.js - one Axios instance for the whole app.
 *  - baseURL comes from VITE_API_BASE_URL (.env)
 *  - adds the JWT to every request
 *  - if the server says 401 (token expired), logs the user out
 */
import axios from 'axios';

export const TOKEN_KEY = 'ita_token';
export const USER_KEY = 'ita_user';

const api = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/api',
  timeout: 30000,
});

// Before each request: attach "Authorization: Bearer <token>"
api.interceptors.request.use((config) => {
  const token = localStorage.getItem(TOKEN_KEY);
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// After each response: handle an expired/invalid session in one place
api.interceptors.response.use(
  (response) => response,
  (error) => {
    const isLogin = error.config?.url?.includes('/auth/login');
    if (error.response?.status === 401 && !isLogin) {
      localStorage.removeItem(TOKEN_KEY);
      localStorage.removeItem(USER_KEY);
      window.dispatchEvent(new Event('auth:logout')); // AuthContext listens
    }
    return Promise.reject(error);
  }
);

/** Turn any Axios error into a short message for a toast. */
export function getErrorMessage(error, fallback = 'Something went wrong.') {
  if (error.response) {
    const { error: message, details } = error.response.data || {};
    if (Array.isArray(details) && details.length) return `${message}: ${details.join(' ')}`;
    return message || fallback;
  }
  if (error.code === 'ECONNABORTED') return 'The server took too long to respond.';
  if (error.request) return 'Cannot reach the server. Is the backend running?';
  return error.message || fallback;
}

export default api;
