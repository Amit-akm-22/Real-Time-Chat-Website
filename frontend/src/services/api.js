import axios from 'axios';

const rawApiUrl = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';
export const API_BASE_URL = rawApiUrl.replace(/\/+$/, '');

// Derive Socket.IO server origin cleanly from API URL without /api path
export const SOCKET_ORIGIN = (() => {
  try {
    return new URL(API_BASE_URL).origin;
  } catch {
    return 'http://localhost:5000';
  }
})();

// Access token lives strictly in memory, never in localStorage
let inMemoryAccessToken = null;

export const getAccessToken = () => inMemoryAccessToken;
export const setAccessToken = (token) => {
  inMemoryAccessToken = token || null;
};

let authListeners = {
  onTokenRefreshed: null,
  onAuthFailure: null,
};

export const registerAuthHandlers = (handlers) => {
  authListeners = { ...authListeners, ...handlers };
};

const api = axios.create({
  baseURL: API_BASE_URL,
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json',
  },
});

let sharedRefreshPromise = null;

export const refreshAccessToken = async () => {
  if (!sharedRefreshPromise) {
    sharedRefreshPromise = axios
      .post(
        `${API_BASE_URL}/auth/refresh`,
        {},
        {
          withCredentials: true,
          headers: { 'Content-Type': 'application/json' },
        }
      )
      .then((response) => {
        const newAccessToken = response.data?.data?.accessToken;
        const user = response.data?.data?.user;
        if (!newAccessToken) {
          throw new Error('Refresh response missing access token');
        }
        setAccessToken(newAccessToken);
        authListeners.onTokenRefreshed?.(newAccessToken, user);
        return { accessToken: newAccessToken, user };
      })
      .catch((error) => {
        setAccessToken(null);
        throw error;
      })
      .finally(() => {
        sharedRefreshPromise = null;
      });
  }

  return sharedRefreshPromise;
};

api.interceptors.request.use(
  (config) => {
    const token = getAccessToken();
    if (token) {
      config.headers = config.headers || {};
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

const AUTH_SKIP_REFRESH_PATHS = ['/auth/login', '/auth/register', '/auth/refresh'];

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;
    const status = error.response?.status;
    const requestUrl = originalRequest?.url || '';

    const shouldAttemptRefresh =
      status === 401 &&
      originalRequest &&
      !originalRequest._retry &&
      !AUTH_SKIP_REFRESH_PATHS.some((path) => requestUrl.includes(path));

    if (!shouldAttemptRefresh) {
      return Promise.reject(error);
    }

    originalRequest._retry = true;

    try {
      const { accessToken } = await refreshAccessToken();
      originalRequest.headers = originalRequest.headers || {};
      originalRequest.headers.Authorization = `Bearer ${accessToken}`;
      return api(originalRequest);
    } catch (refreshErr) {
      authListeners.onAuthFailure?.();
      return Promise.reject(refreshErr);
    }
  }
);

export const extractApiErrorMessage = (error, fallback = 'Something went wrong. Please try again.') => {
  return (
    error?.response?.data?.message ||
    error?.response?.data?.errors?.[0]?.message ||
    error?.message ||
    fallback
  );
};

export default api;
