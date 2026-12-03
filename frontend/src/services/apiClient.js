import axios from 'axios';
import { executeSerializedRefresh } from './sessionCoordinator';

// ==============================================================================
// Central Axios API Client
// Handles Base URL, Bearer Auth Token Injection, and Uniform ApiResponse Unwrapping
// ==============================================================================

const rawBaseUrl = (import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/api').trim().replace(/\/+$/, '');
const API_BASE_URL = rawBaseUrl.endsWith('/api') ? rawBaseUrl : `${rawBaseUrl}/api`;

export const axiosInstance = axios.create({
  baseURL: API_BASE_URL,
  timeout: 15000,
  headers: {
    'Content-Type': 'application/json',
  },
});

function readStoredToken(key) {
  try {
    return sessionStorage.getItem(key) || localStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeStoredToken(key, value, persist = true) {
  try {
    if (!value) {
      localStorage.removeItem(key);
      sessionStorage.removeItem(key);
      return;
    }
    if (persist) {
      localStorage.setItem(key, value);
      sessionStorage.removeItem(key);
    } else {
      sessionStorage.setItem(key, value);
      localStorage.removeItem(key);
    }
  } catch {
    // Non-browser or storage restricted environment
  }
}

// Request Interceptor: Automatically inject Bearer token
axiosInstance.interceptors.request.use(
  (config) => {
    const token = readStoredToken('cp_auth_token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// Response Interceptor: Automatically unwrap response.data, refresh on 401 when refresh token exists, and normalize errors
axiosInstance.interceptors.response.use(
  (response) => {
    // Unwraps response payload directly
    return response.data;
  },
  async (error) => {
    const originalConfig = error.config;
    const url = originalConfig?.url || '';
    const isAuthBypassRoute =
      url.includes('/auth/login') ||
      url.includes('/auth/refresh') ||
      url.includes('/auth/logout') ||
      url.includes('/auth/register-otp/');

    if (error.response?.status === 401) {
      let storedRefreshToken = null;
      let isSessionOnly = false;
      try {
        const sessionRefresh = sessionStorage.getItem('cp_refresh_token');
        if (sessionRefresh) {
          storedRefreshToken = sessionRefresh;
          isSessionOnly = true;
        } else {
          storedRefreshToken = localStorage.getItem('cp_refresh_token');
        }
      } catch {
        // Non-browser environment
      }

      if (originalConfig && !originalConfig._retry && !isAuthBypassRoute && storedRefreshToken) {
        originalConfig._retry = true;
        try {
          const refreshed = await executeSerializedRefresh(async () => {
            const res = await axiosInstance.post('/auth/refresh', {
              refreshToken: storedRefreshToken,
            });
            return res?.data || res;
          });
          if (refreshed?.token) {
            writeStoredToken('cp_auth_token', refreshed.token, !isSessionOnly);
            if (refreshed.refreshToken) {
              writeStoredToken('cp_refresh_token', refreshed.refreshToken, !isSessionOnly);
            }
            originalConfig.headers = originalConfig.headers || {};
            originalConfig.headers.Authorization = `Bearer ${refreshed.token}`;
            return axiosInstance(originalConfig);
          }
        } catch {
          // Refresh failed; fall through to token cleanup
        }
      }

      if (!isAuthBypassRoute) {
        writeStoredToken('cp_auth_token', null);
      }
    }
    const message =
      error.response?.data?.error ||
      error.response?.data?.message ||
      error.message ||
      'Network request failed';
    const customError = new Error(message);
    customError.status = error.response?.status;
    customError.data = error.response?.data;
    return Promise.reject(customError);
  }
);

export const apiClient = {
  defaults: axiosInstance.defaults,

  getToken() {
    return readStoredToken('cp_auth_token');
  },

  setToken(token, persist = true) {
    writeStoredToken('cp_auth_token', token, persist);
  },

  clearToken() {
    writeStoredToken('cp_auth_token', null);
  },

  async get(endpoint, config = {}) {
    return axiosInstance.get(endpoint, config);
  },

  async post(endpoint, data, config = {}) {
    return axiosInstance.post(endpoint, data, config);
  },

  async put(endpoint, data, config = {}) {
    return axiosInstance.put(endpoint, data, config);
  },

  async patch(endpoint, data, config = {}) {
    return axiosInstance.patch(endpoint, data, config);
  },

  async delete(endpoint, config = {}) {
    return axiosInstance.delete(endpoint, config);
  },

  async request(config) {
    return axiosInstance(config);
  },
};

export default apiClient;
