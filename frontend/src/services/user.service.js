import api from './api.js';

export const userService = {
  async getUsers(params = {}) {
    const res = await api.get('/users', { params });
    return res.data.data;
  },

  async searchUsers(query, limit = 20) {
    const res = await api.get('/users/search', {
      params: { q: query, limit },
    });
    return res.data.data.users;
  },

  async getOnlineUsers() {
    const res = await api.get('/users/online');
    return res.data.data;
  },

  async getStats() {
    const res = await api.get('/users/stats');
    return res.data.data;
  },

  async getUserById(id) {
    const res = await api.get(`/users/${id}`);
    return res.data.data.user;
  },
};
