import { create } from 'zustand';
import { User } from '../types';
import { userApi } from '../services/api';

interface AuthState {
  user: User | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  error: string | null;

  // Actions
  setUser: (user: User | null) => void;
  setAuthenticated: (value: boolean) => void;
  setLoading: (value: boolean) => void;
  setError: (error: string | null) => void;

  // Async actions
  initialize: () => Promise<void>;
  checkAuth: () => Promise<void>;
  logout: () => Promise<void>;
  updateProfile: (data: { displayName?: string; avatarUrl?: string }) => Promise<void>;
  updateStatus: (status: 'ONLINE' | 'AFK' | 'OFFLINE') => Promise<void>;
}

// Default dev user
const DEV_USER: User = {
  id: 'dev-user-001',
  username: 'devuser',
  email: 'dev@chatapp.local',
  displayName: 'Developer',
  avatarUrl: null,
  status: 'ONLINE',
  lastSeen: new Date().toISOString(),
};

export const useAuthStore = create<AuthState>((set, get) => ({
  user: DEV_USER,
  isAuthenticated: true,
  isLoading: false,
  error: null,

  setUser: (user) => set({ user }),
  setAuthenticated: (value) => set({ isAuthenticated: value }),
  setLoading: (value) => set({ isLoading: value }),
  setError: (error) => set({ error }),

  initialize: async () => {
    // In dev mode, set fake token for socket connection
    localStorage.setItem('token', 'dev-token-fake');
    // Always authenticated as dev user
    try {
      const response = await userApi.getMe();
      if (response.data?.user) {
        set({
          user: response.data.user,
          isAuthenticated: true,
          isLoading: false,
        });
      } else {
        set({
          user: DEV_USER,
          isAuthenticated: true,
          isLoading: false,
        });
      }
    } catch {
      set({
        user: DEV_USER,
        isAuthenticated: true,
        isLoading: false,
      });
    }
  },

  checkAuth: async () => {
    // DEV MODE: Always authenticated, just ensure token exists
    localStorage.setItem('token', 'dev-token-fake');
    set({
      user: DEV_USER,
      isAuthenticated: true,
      isLoading: false,
    });
  },

  logout: async () => {
    // In dev mode, just reset to dev user
    set({
      user: DEV_USER,
      isAuthenticated: true,
    });
  },

  updateProfile: async (data) => {
    try {
      const response = await userApi.updateProfile(data);
      set({ user: { ...get().user!, ...response.data.user } });
    } catch (error) {
      // Update locally in dev mode
      set({ user: { ...get().user!, ...data } });
    }
  },

  updateStatus: async (status) => {
    try {
      await userApi.updateStatus(status);
      set({ user: { ...get().user!, status } });
    } catch {
      // Update locally in dev mode
      set({ user: { ...get().user!, status } });
    }
  },
}));

// Aliases for backward compatibility
export const login = async () => {};
export const register = async () => {};
export const checkAuth = async () => {};
