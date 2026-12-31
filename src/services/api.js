import axios from 'axios';

export const HOSTED_BACKEND_URL = 'https://billing-backend-xhih.onrender.com/api';

const envApiUrl = import.meta.env.VITE_API_URL;
const resolvedBaseUrl =
  envApiUrl && envApiUrl !== '/api'
    ? envApiUrl
    : import.meta.env.PROD
      ? HOSTED_BACKEND_URL
      : envApiUrl || '/api';

export function resolveAssetUrl(assetPath) {
  if (!assetPath) return '';
  if (/^(https?:|data:|blob:)/i.test(assetPath)) {
    return assetPath;
  }
  const normalizedPath = assetPath.startsWith('/') ? assetPath : `/${assetPath}`;
  if (resolvedBaseUrl.startsWith('http')) {
    const backendOrigin = resolvedBaseUrl.replace(/\/api\/?$/, '');
    return `${backendOrigin}${normalizedPath}`;
  }
  return normalizedPath;
}

export function getPublicWebOrigin() {
  const configured = import.meta.env.VITE_PUBLIC_WEB_URL;
  if (configured && configured.trim()) {
    return configured.trim().replace(/\/$/, '');
  }
  return window.location.origin;
}

// =========================================================================
// High-Speed Stale-While-Revalidate (SWR) Client Cache
// Prevents repeated skeleton loaders on tab switches & route transitions.
// =========================================================================
const memoryCache = new Map();
const MAX_CACHE_AGE_MS = 10 * 60 * 1000; // 10 minutes
const SS_PREFIX = 'billflow_swr_';

function getCurrentScope() {
  try {
    const tok = localStorage.getItem('client_admin_token') || '';
    return tok ? tok.slice(-12) : 'anon';
  } catch {
    return 'anon';
  }
}

function buildCacheKey(url, params) {
  const cleanUrl = (url || '').split('?')[0];
  let queryStr = '';
  if (params && typeof params === 'object') {
    const entries = Object.entries(params)
      .filter(([, v]) => v !== undefined && v !== null && v !== '')
      .sort(([a], [b]) => a.localeCompare(b));
    if (entries.length > 0) {
      queryStr = '?' + entries.map(([k, v]) => `${k}=${encodeURIComponent(String(v))}`).join('&');
    }
  } else if (url && url.includes('?')) {
    queryStr = '?' + url.split('?')[1];
  }
  return `${getCurrentScope()}::${cleanUrl}${queryStr}`;
}

export function readApiCache(url, params = null, maxAgeMs = MAX_CACHE_AGE_MS) {
  const key = buildCacheKey(url, params);
  const mem = memoryCache.get(key);
  if (mem && Date.now() - mem.ts <= maxAgeMs) {
    return mem.data;
  }
  try {
    const raw = sessionStorage.getItem(SS_PREFIX + key);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && Date.now() - parsed.ts <= maxAgeMs) {
        memoryCache.set(key, parsed);
        return parsed.data;
      }
      sessionStorage.removeItem(SS_PREFIX + key);
    }
  } catch {}
  return null;
}

export function writeApiCache(url, params, payload) {
  if (!payload || payload?.success === false) return;
  const key = buildCacheKey(url, params);
  const record = { ts: Date.now(), data: payload };
  memoryCache.set(key, record);
  try {
    sessionStorage.setItem(SS_PREFIX + key, JSON.stringify(record));
  } catch {}
}

export function invalidateApiCache(prefixes = []) {
  const scopePrefix = `${getCurrentScope()}::`;
  const list = Array.isArray(prefixes) ? prefixes : [prefixes];
  for (const key of Array.from(memoryCache.keys())) {
    if (!key.startsWith(scopePrefix) || list.some((p) => key.slice(scopePrefix.length).startsWith(p))) {
      memoryCache.delete(key);
    }
  }
  try {
    for (let i = sessionStorage.length - 1; i >= 0; i--) {
      const k = sessionStorage.key(i);
      if (k && k.startsWith(SS_PREFIX + scopePrefix)) {
        const routePart = k.slice((SS_PREFIX + scopePrefix).length);
        if (list.some((p) => routePart.startsWith(p))) {
          sessionStorage.removeItem(k);
        }
      }
    }
  } catch {}
}

export function clearAllApiCache() {
  memoryCache.clear();
  try {
    for (let i = sessionStorage.length - 1; i >= 0; i--) {
      const k = sessionStorage.key(i);
      if (k && k.startsWith(SS_PREFIX)) {
        sessionStorage.removeItem(k);
      }
    }
  } catch {}
}

function getInvalidationTargets(url) {
  if (!url) return [];
  if (url.includes('/admin/categories')) return ['/admin/categories', '/admin/products', '/admin/stats'];
  if (url.includes('/admin/products')) return ['/admin/products', '/admin/categories', '/admin/stats'];
  if (url.includes('/admin/invoices')) return ['/admin/invoices', '/admin/stats'];
  if (url.includes('/admin/employees')) return ['/admin/employees', '/admin/stats'];
  if (url.includes('/admin/bill-settings')) return ['/admin/bill-settings', '/admin/stats', '/admin/payment-modes'];
  if (url.includes('/admin/payment-modes')) return ['/admin/payment-modes', '/admin/bill-settings'];
  if (url.includes('/admin/subscription')) {
    try { sessionStorage.removeItem('admin_sub_badge_cache'); } catch {}
    return ['/admin/subscription', '/admin/stats'];
  }
  if (url.includes('/admin/tickets')) return ['/admin/tickets'];
  if (url.includes('/auth/profile')) return ['/auth/profile', '/admin/bill-settings', '/admin/stats'];
  return [];
}

let prefetchedOnce = false;
export function prefetchCommonRoutes(isStaff = false) {
  if (prefetchedOnce) return;
  prefetchedOnce = true;

  const jobs = [
    !readApiCache('/admin/categories') ? api.get('/admin/categories').catch(() => {}) : null,
    !readApiCache('/admin/products', { page: 1, limit: 10, categoryId: 'ALL' })
      ? api.get('/admin/products', { params: { page: 1, limit: 10, categoryId: 'ALL' } }).catch(() => {})
      : null,
    !readApiCache('/admin/products', { limit: 150, status: 'active' })
      ? api.get('/admin/products', { params: { limit: 150, status: 'active' } }).catch(() => {})
      : null,
    !readApiCache('/admin/invoices', { page: 1, limit: 15 })
      ? api.get('/admin/invoices', { params: { page: 1, limit: 15 } }).catch(() => {})
      : null,
  ];

  if (!isStaff) {
    if (!readApiCache('/admin/bill-settings')) {
      jobs.push(api.get('/admin/bill-settings').catch(() => {}));
    }
    if (!readApiCache('/admin/subscription')) {
      jobs.push(api.get('/admin/subscription').catch(() => {}));
    }
  }

  Promise.all(jobs.filter(Boolean)).catch(() => {});
}

const api = axios.create({
  baseURL: resolvedBaseUrl,
  timeout: 45000,
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('client_admin_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (response) => {
    const method = (response.config?.method || 'get').toLowerCase();
    const url = response.config?.url || '';
    if (method === 'get') {
      writeApiCache(url, response.config?.params, response.data);
    } else {
      const targets = getInvalidationTargets(url);
      if (targets.length > 0) invalidateApiCache(targets);
    }
    return response;
  },
  (error) => {
    if (error.response?.status === 401) {
      if (!window.location.pathname.includes('/login')) {
        clearAllApiCache();
        localStorage.removeItem('client_admin_token');
        localStorage.removeItem('client_admin_user');
        window.location.href = '/login';
      }
    }
    return Promise.reject(error);
  }
);

export default api;
