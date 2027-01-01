/**
 * GoOnStay Centralized HTTP Client (apiClient)
 * 
 * Powered by Axios with:
 * - Centralized environment baseURL
 * - Automatic JWT Bearer token attachment
 * - Concurrent 401 token refresh mutex (stampede prevention)
 * - Safe in-flight GET request deduplication
 * - Native AbortController request cancellation support
 * - Multipart/form-data upload helper
 * - Normalized error responses
 */

import axios from 'axios';
import { API_CONFIG, STORAGE_KEYS, API_BASE_URL } from '../config/apiConfig';
import { parseApiError } from '../utils/errorHandler';

// Create core Axios instance
const apiClient = axios.create(API_CONFIG);

// Request interceptor: Attach Authorization header if token exists & handle multipart
apiClient.interceptors.request.use(
  (config) => {
    const rawToken =
      localStorage.getItem(STORAGE_KEYS.ACCESS_TOKEN) ||
      localStorage.getItem('accessToken') ||
      localStorage.getItem('token');
    const token = typeof rawToken === 'string' ? rawToken.trim() : '';
    const isValidToken = token && token !== 'null' && token !== 'undefined';

    if (isValidToken) {
      if (typeof config.headers?.set === 'function') {
        config.headers.set('Authorization', `Bearer ${token}`);
      } else if (config.headers) {
        config.headers.Authorization = `Bearer ${token}`;
      }
    }

    // Never force manual multipart/form-data Content-Type; allow browser/axios to set boundary automatically
    if (config.data instanceof FormData && config.headers) {
      delete config.headers['Content-Type'];
      delete config.headers['content-type'];
    }

    return config;
  },
  (error) => Promise.reject(error)
);

// Token refresh mutex state
let isRefreshing = false;
let failedQueue = [];

const processQueue = (error, token = null) => {
  failedQueue.forEach((prom) => {
    if (error) {
      prom.reject(error);
    } else {
      prom.resolve(token);
    }
  });
  failedQueue = [];
};

// Lightweight TTL cache for static metadata endpoints
const staticTtlCache = new Map();
const CACHEABLE_ENDPOINTS = [
  '/hotels/cities/',
  '/hotels/amenities/',
  '/coupons/available/',
  '/notifications/unread-count/',
  '/platform-settings/',
  '/hotels/categories/',
  '/staff/departments/',
  '/staff/dashboard/'
];
const DEFAULT_TTL_MS = 30000; // 30 seconds

export const clearApiCache = (pattern) => {
  if (!pattern) {
    staticTtlCache.clear();
    return;
  }
  for (const key of staticTtlCache.keys()) {
    if (key.includes(pattern)) {
      staticTtlCache.delete(key);
    }
  }
};

// Response interceptor: Handle 401, refresh token, and Server Offline detection
apiClient.interceptors.response.use(
  (response) => {
    // Invalidate static metadata cache on successful state mutations
    const method = response.config?.method?.toLowerCase();
    if (['post', 'put', 'patch', 'delete'].includes(method)) {
      const url = response.config?.url || '';
      if (url.includes('/hotels/')) {
        clearApiCache('/hotels/');
      } else if (url.includes('/coupons/')) {
        clearApiCache('/coupons/');
      }
    }
    return response;
  },
  async (error) => {
    // If request was canceled by AbortController, rethrow immediately without refresh attempt
    if (axios.isCancel(error)) {
      return Promise.reject(error);
    }

    const originalRequest = error.config;

    // Do not attempt refresh or trigger session wipe on staff check endpoints or login endpoints
    const isStaffRoute = originalRequest?.url?.includes('/staff/me/') || originalRequest?.url?.includes('/staff/login/');
    if (isStaffRoute) {
      return Promise.reject(error);
    }

    const isAuthRoute =
      originalRequest?.url?.includes('/users/login/') ||
      originalRequest?.url?.includes('/users/token/refresh/');

    if (error.response?.status === 401 && !originalRequest._retry && !isAuthRoute) {
      if (isRefreshing) {
        // Enqueue request while another refresh is already in flight
        return new Promise((resolve, reject) => {
          failedQueue.push({ resolve, reject });
        })
          .then((token) => {
            originalRequest.headers.Authorization = `Bearer ${token}`;
            return apiClient(originalRequest);
          })
          .catch((err) => Promise.reject(err));
      }

      originalRequest._retry = true;
      isRefreshing = true;

      const refreshToken = localStorage.getItem(STORAGE_KEYS.REFRESH_TOKEN);

      if (refreshToken) {
        try {
          // Use a raw axios post to bypass interceptors
          const res = await axios.post(`${API_BASE_URL}/users/token/refresh/`, {
            refresh: refreshToken,
          });

          const newAccessToken = res.data.access;
          localStorage.setItem(STORAGE_KEYS.ACCESS_TOKEN, newAccessToken);
          apiClient.defaults.headers.common.Authorization = `Bearer ${newAccessToken}`;

          processQueue(null, newAccessToken);
          isRefreshing = false;

          originalRequest.headers.Authorization = `Bearer ${newAccessToken}`;
          return apiClient(originalRequest);
        } catch (refreshErr) {
          processQueue(refreshErr, null);
          isRefreshing = false;

          // Clear credentials upon refresh failure
          localStorage.removeItem(STORAGE_KEYS.ACCESS_TOKEN);
          localStorage.removeItem(STORAGE_KEYS.REFRESH_TOKEN);
          localStorage.removeItem(STORAGE_KEYS.USER);

          if (typeof window !== 'undefined' && window.location.pathname !== '/login') {
            window.location.href = '/login';
          }
          return Promise.reject(refreshErr);
        }
      } else {
        isRefreshing = false;
        // No refresh token available
        localStorage.removeItem(STORAGE_KEYS.ACCESS_TOKEN);
        localStorage.removeItem(STORAGE_KEYS.USER);
      }
    }

    return Promise.reject(error);
  }
);

// In-flight GET request deduplication map
const inFlightGetRequests = new Map();

const originalGet = apiClient.get.bind(apiClient);

/**
 * Enhanced GET with deduplication, lightweight TTL caching, and cancellation support
 */
apiClient.get = function (url, config = {}) {
  // If request has already been aborted, reject immediately
  if (config.signal?.aborted) {
    return Promise.reject(new axios.CanceledError('canceled'));
  }

  // If skipDedupe or an AbortSignal is provided, do not share the in-flight promise
  // so one caller's abort cannot cancel or poison another caller's request.
  if (config.skipDedupe || config.signal) {
    return originalGet(url, config);
  }

  const serializedParams = config.params ? JSON.stringify(config.params) : '';
  const requestKey = `${url}::${serializedParams}`;

  // Check TTL cache for static metadata endpoints
  const isCacheable = !config.skipCache && CACHEABLE_ENDPOINTS.some(ep => url.includes(ep));
  if (isCacheable) {
    const cached = staticTtlCache.get(requestKey);
    if (cached && (Date.now() - cached.timestamp < DEFAULT_TTL_MS)) {
      // Return shallow clone of response with deep clone of data
      return Promise.resolve({ ...cached.response, data: JSON.parse(JSON.stringify(cached.response.data)) });
    }
  }

  if (inFlightGetRequests.has(requestKey)) {
    return inFlightGetRequests.get(requestKey);
  }

  const promise = originalGet(url, config)
    .then((res) => {
      if (isCacheable && res && res.status >= 200 && res.status < 300) {
        staticTtlCache.set(requestKey, {
          timestamp: Date.now(),
          response: res
        });
      }
      setTimeout(() => {
        inFlightGetRequests.delete(requestKey);
      }, 1200);
      return res;
    })
    .catch((err) => {
      // Never retain failed or canceled requests in the dedupe map
      inFlightGetRequests.delete(requestKey);
      throw err;
    });

  inFlightGetRequests.set(requestKey, promise);
  return promise;
};

/**
 * Helper for Multipart/Form-Data File Uploads
 */
apiClient.upload = function (url, formData, onUploadProgress, config = {}) {
  const headers = { ...config.headers };
  delete headers['Content-Type'];
  delete headers['content-type'];
  return apiClient.post(url, formData, {
    ...config,
    headers,
    onUploadProgress,
  });
};

/**
 * Helper to normalize any API error
 */
export const normalizeError = (error, fallbackMessage) => {
  return parseApiError(error, fallbackMessage);
};

export default apiClient;
