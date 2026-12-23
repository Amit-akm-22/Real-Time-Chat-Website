import api, { refreshAccessToken, setAccessToken } from './api.js';

export const authService = {
  async register(payload) {
    const res = await api.post('/auth/register', payload);
    const { user, accessToken } = res.data.data;
    setAccessToken(accessToken);
    return { user, accessToken };
  },

  async login(payload) {
    const res = await api.post('/auth/login', payload);
    const { user, accessToken } = res.data.data;
    setAccessToken(accessToken);
    return { user, accessToken };
  },

  async hasActiveSession() {
    const res = await api.get('/auth/session');
    return Boolean(res.data?.data?.hasSession);
  },

  async refresh() {
    return refreshAccessToken();
  },

  async logout() {
    try {
      await api.post('/auth/logout');
    } finally {
      setAccessToken(null);
    }
  },

  async logoutAll() {
    try {
      await api.post('/auth/logout-all');
    } finally {
      setAccessToken(null);
    }
  },

  async getMe() {
    const res = await api.get('/auth/me');
    return res.data.data.user;
  },

  async updateProfile(payload) {
    const res = await api.patch('/auth/me', payload);
    return res.data.data.user;
  },
};
