import api from './api.js';

export const roomService = {
  async getRooms(params = {}) {
    const res = await api.get('/rooms', { params });
    return res.data.data.rooms;
  },

  async createRoom(payload) {
    const res = await api.post('/rooms', payload);
    return res.data.data.room;
  },

  async getRoomById(id) {
    const res = await api.get(`/rooms/${id}`);
    return res.data.data.room;
  },

  async joinRoom(id, roomCode) {
    const res = await api.post(`/rooms/${id}/join`, roomCode ? { roomCode } : {});
    return res.data.data.room;
  },

  async joinRoomByCode(roomCode) {
    const res = await api.post('/rooms/join-by-code', { roomCode });
    return res.data.data.room;
  },

  async leaveRoom(id) {
    const res = await api.post(`/rooms/${id}/leave`);
    return res.data.data;
  },

  async getRoomMembers(id) {
    const res = await api.get(`/rooms/${id}/members`);
    return res.data.data;
  },

  async getRoomMessages(id, { cursor = null, limit = 30 } = {}) {
    const params = { limit };
    if (cursor) params.cursor = cursor;
    const res = await api.get(`/rooms/${id}/messages`, { params });
    return res.data.data;
  },

  async markRoomRead(id) {
    const res = await api.patch(`/rooms/${id}/read`);
    return res.data.data;
  },
};
