import api from './api.js';

export const chatService = {
  async getConversations(params = {}) {
    const res = await api.get('/conversations', { params });
    return res.data.data;
  },

  async createOrGetDirectConversation(recipientId) {
    const res = await api.post('/conversations/direct', { recipientId });
    return res.data.data.conversation;
  },

  async getConversationById(id) {
    const res = await api.get(`/conversations/${id}`);
    return res.data.data.conversation;
  },

  async getConversationMessages(id, { cursor = null, limit = 30 } = {}) {
    const params = { limit };
    if (cursor) params.cursor = cursor;
    const res = await api.get(`/conversations/${id}/messages`, { params });
    return res.data.data;
  },

  async toggleFavourite(id) {
    const res = await api.patch(`/conversations/${id}/favourite`);
    return res.data.data;
  },

  async acceptConversation(id) {
    const res = await api.patch(`/conversations/${id}/accept`);
    return res.data.data;
  },

  async markConversationRead(id) {
    const res = await api.patch(`/conversations/${id}/read`);
    return res.data.data;
  },

  async sendMessage(payload) {
    const res = await api.post('/messages', payload);
    return res.data.data;
  },

  async uploadAttachments({ files, conversationId = null, roomId = null }) {
    const formData = new FormData();
    if (conversationId) formData.append('conversationId', conversationId);
    if (roomId) formData.append('roomId', roomId);
    for (const file of files) {
      formData.append('files', file);
    }
    const res = await api.post('/files/upload', formData, {
      headers: { 'Content-Type': undefined },
    });
    return res.data.data.attachments;
  },

  async fetchFileBlob(fileId, download = false) {
    const res = await api.get(`/files/${fileId}`, {
      params: download ? { download: '1' } : undefined,
      responseType: 'blob',
    });
    return res.data;
  },
};

export const formatFileSize = (bytes = 0) => {
  if (!bytes || bytes < 1024) return `${bytes || 0} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
};

export const formatMessagePreview = (msg) => {
  if (!msg) return '';
  if (msg.content && msg.content.trim()) return msg.content;
  const count = msg.attachments?.length || 0;
  if (count === 0) return '';
  const first = msg.attachments[0];
  if (first.kind === 'image') {
    return count > 1 ? `📷 ${count} photos` : '📷 Photo';
  }
  return count > 1 ? `📎 ${count} files` : `📎 ${first.filename || 'File'}`;
};
