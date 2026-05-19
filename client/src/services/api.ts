import axios, { AxiosError, InternalAxiosRequestConfig } from 'axios';
import { supabase, isSupabaseConfigured } from '../lib/supabase';

const API_URL = import.meta.env.VITE_API_URL || '';

// Create axios instance
export const api = axios.create({
  baseURL: `${API_URL}/api`,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Request interceptor - add Supabase auth token
api.interceptors.request.use(
  async (config: InternalAxiosRequestConfig) => {
    if (isSupabaseConfigured) {
      const { data: { session } } = await supabase.auth.getSession();
      const token = session?.access_token;
      if (token) {
        config.headers.Authorization = `Bearer ${token}`;
      }
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// Response interceptor - handle auth errors
api.interceptors.response.use(
  (response) => response,
  async (error: AxiosError) => {
    const originalRequest = error.config as InternalAxiosRequestConfig & { _retry?: boolean };

    // Handle 401 errors - token expired or invalid
    if (error.response?.status === 401 && !originalRequest._retry && isSupabaseConfigured) {
      originalRequest._retry = true;

      // Refresh session with Supabase
      const { data: { session }, error: refreshError } = await supabase.auth.refreshSession();

      if (refreshError || !session) {
        // Refresh failed, logout user
        await supabase.auth.signOut();
        window.location.href = '/login';
        return Promise.reject(refreshError);
      }

      // Retry with new token
      originalRequest.headers.Authorization = `Bearer ${session.access_token}`;
      return api(originalRequest);
    }

    return Promise.reject(error);
  }
);

// Auth API
export const authApi = {
  login: (email: string, password: string) =>
    api.post('/auth/login', { email, password }),

  register: (data: { email: string; username: string; password: string }) =>
    api.post('/auth/register', data),

  logout: () => api.post('/auth/logout'),

  logoutAll: () => api.post('/auth/logout-all'),

  getSessions: () => api.get('/auth/sessions'),

  deleteSession: (sessionId: string) =>
    api.delete(`/auth/sessions/${sessionId}`),

  changePassword: (currentPassword: string, newPassword: string) =>
    api.post('/auth/change-password', { currentPassword, newPassword }),

  deleteAccount: (password: string) =>
    api.delete('/auth/account', { data: { password } }),
};

// User API
export const userApi = {
  getMe: () => api.get('/users/me'),

  updateProfile: (data: { displayName?: string; avatarUrl?: string }) =>
    api.patch('/users/me', data),

  updateStatus: (status: 'ONLINE' | 'AFK' | 'OFFLINE') =>
    api.patch('/users/me/status', { status }),

  searchUsers: (query: string) =>
    api.get('/users/search', { params: { q: query } }),

  getUserProfile: (userId: string) =>
    api.get(`/users/${userId}/profile`),
};

// Friends API
export const friendsApi = {
  getFriends: () => api.get('/friends'),

  getPendingRequests: () => api.get('/friends/pending'),

  sendRequest: (username: string, requestText?: string) =>
    api.post('/friends/requests', { username, requestText }),

  acceptRequest: (requestId: string) =>
    api.post(`/friends/requests/${requestId}/accept`),

  rejectRequest: (requestId: string) =>
    api.post(`/friends/requests/${requestId}/reject`),

  removeFriend: (friendId: string) =>
    api.delete(`/friends/${friendId}`),

  blockUser: (userId: string) =>
    api.post(`/friends/block/${userId}`),

  unblockUser: (userId: string) =>
    api.delete(`/friends/block/${userId}`),

  getBlockedUsers: () => api.get('/friends/blocked'),
};

// Rooms API
export const roomsApi = {
  createRoom: (data: { name: string; description?: string; isPrivate?: boolean }) =>
    api.post('/rooms', data),

  getPublicRooms: () => api.get('/rooms/public'),

  getMyRooms: () => api.get('/rooms/my'),

  getRoomById: (roomId: string) => api.get(`/rooms/${roomId}`),

  joinRoom: (roomId: string) => api.post(`/rooms/${roomId}/join`),

  leaveRoom: (roomId: string) => api.post(`/rooms/${roomId}/leave`),

  deleteRoom: (roomId: string) => api.delete(`/rooms/${roomId}`),

  getMembers: (roomId: string) => api.get(`/rooms/${roomId}/members`),

  updateMemberRole: (roomId: string, userId: string, role: 'ADMIN' | 'MEMBER') =>
    api.patch(`/rooms/${roomId}/members/${userId}/role`, { role }),

  removeMember: (roomId: string, userId: string) =>
    api.delete(`/rooms/${roomId}/members/${userId}`),

  banUser: (roomId: string, userId: string, reason?: string) =>
    api.post(`/rooms/${roomId}/bans/${userId}`, { reason }),

  unbanUser: (roomId: string, userId: string) =>
    api.delete(`/rooms/${roomId}/bans/${userId}`),

  getBannedUsers: (roomId: string) => api.get(`/rooms/${roomId}/bans`),
};

// Messages API
export const messagesApi = {
  getMessages: (roomId: string, cursor?: string, limit: number = 50) =>
    api.get(`/messages/room/${roomId}`, { params: { cursor, limit } }),

  sendMessage: (roomId: string, content: string, replyToId?: string, fileIds?: string[]) =>
    api.post(`/messages/room/${roomId}`, { content, replyToId, fileIds }),

  editMessage: (messageId: string, content: string) =>
    api.patch(`/messages/${messageId}`, { content }),

  deleteMessage: (messageId: string) =>
    api.delete(`/messages/${messageId}`),

  getUnreadCount: (roomId: string) =>
    api.get(`/messages/room/${roomId}/unread`),

  getDMRooms: () => api.get('/messages/dm'),

  getOrCreateDMRoom: (friendId: string) =>
    api.post(`/messages/dm/${friendId}`),

  // Reactions
  addReaction: (messageId: string, emoji: string) =>
    api.post(`/messages/${messageId}/reactions`, { emoji }),

  removeReaction: (messageId: string, emoji: string) =>
    api.delete(`/messages/${messageId}/reactions/${emoji}`),

  getReactions: (messageId: string) =>
    api.get(`/messages/${messageId}/reactions`),
};

// Uploads API
export const uploadsApi = {
  uploadFile: (file: File, roomId?: string) => {
    const formData = new FormData();
    formData.append('file', file);
    if (roomId) {
      formData.append('roomId', roomId);
    }
    return api.post('/uploads', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
  },

  getMyFiles: () => api.get('/uploads/my'),

  getRoomFiles: (roomId: string) =>
    api.get(`/uploads/room/${roomId}`),

  downloadFile: (fileId: string) =>
    api.get(`/uploads/${fileId}/download`, { responseType: 'blob' }),

  deleteFile: (fileId: string) =>
    api.delete(`/uploads/${fileId}`),
};
