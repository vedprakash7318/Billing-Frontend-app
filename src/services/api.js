import axios from 'axios';

export const HOSTED_BACKEND_URL = 'https://billing-backend-xhih.onrender.com/api';

const envApiUrl = import.meta.env.VITE_API_URL;
const resolvedBaseUrl =
  envApiUrl && envApiUrl !== '/api'
    ? envApiUrl
    : import.meta.env.PROD
      ? HOSTED_BACKEND_URL
      : envApiUrl || '/api';

export function getPublicWebOrigin() {
  const configured = import.meta.env.VITE_PUBLIC_WEB_URL;
  if (configured && configured.trim()) {
    return configured.trim().replace(/\/$/, '');
  }
  return window.location.origin;
}

const api = axios.create({
  baseURL: resolvedBaseUrl,
  timeout: 25000,
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('client_admin_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      if (!window.location.pathname.includes('/login')) {
        localStorage.removeItem('client_admin_token');
        localStorage.removeItem('client_admin_user');
        window.location.href = '/login';
      }
    }
    return Promise.reject(error);
  }
);

export default api;
