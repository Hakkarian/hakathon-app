import { create } from 'zustand';
import { supabase } from '../lib/supabase';
import type { User as SupabaseUser } from '@supabase/supabase-js';
import { userApi } from '../services/api';

export interface User {
  id: string;
  username: string;
  email: string;
  displayName: string | null;
  avatarUrl: string | null;
  status: 'ONLINE' | 'AFK' | 'OFFLINE';
  lastSeen: string;
}

interface AuthState {
  user: User | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  error: string | null;
  needsEmailConfirmation: boolean;

  // Actions
  setUser: (user: User | null) => void;
  setAuthenticated: (value: boolean) => void;
  setLoading: (value: boolean) => void;
  setError: (error: string | null) => void;
  setNeedsEmailConfirmation: (value: boolean) => void;

  // Async actions
  initialize: () => Promise<void>;
  login: (email: string, password: string) => Promise<void>;
  register: (data: { email: string; username: string; password: string }) => Promise<{ requiresConfirmation: boolean }>;
  logout: () => Promise<void>;
  checkAuth: () => Promise<void>;
  resendConfirmationEmail: (email: string) => Promise<void>;
  updateProfile: (data: { displayName?: string; avatarUrl?: string }) => Promise<void>;
  updateStatus: (status: 'ONLINE' | 'AFK' | 'OFFLINE') => Promise<void>;
}

// Sync Supabase user with backend user
async function syncUserWithBackend(
  supabaseUser: SupabaseUser | null,
  token: string | undefined,
  username?: string
): Promise<User | null> {
  if (!token || !supabaseUser) return null;

  try {
    // Call backend to sync/create user
    await fetch(`${import.meta.env.VITE_API_URL || ''}/api/auth/supabase-callback`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        id: supabaseUser.id,
        email: supabaseUser.email,
        username: username || supabaseUser.user_metadata?.username,
      }),
    });

    // Fetch full user profile from backend
    const response = await userApi.getMe();
    return response.data.user;
  } catch (error) {
    console.error('Failed to sync user with backend:', error);
    return null;
  }
}

export const useAuthStore = create<AuthState>((set, get) => ({
  user: null,
  isAuthenticated: false,
  isLoading: true,
  error: null,
  needsEmailConfirmation: false,

  setUser: (user) => set({ user }),
  setAuthenticated: (value) => set({ isAuthenticated: value }),
  setLoading: (value) => set({ isLoading: value }),
  setError: (error) => set({ error }),
  setNeedsEmailConfirmation: (value) => set({ needsEmailConfirmation: value }),

  initialize: async () => {
    try {
      // Get initial session from Supabase
      const { data: { session } } = await supabase.auth.getSession();

      if (session?.user) {
        const user = await syncUserWithBackend(session.user, session.access_token);
        set({
          user,
          isAuthenticated: !!user,
          isLoading: false,
        });
      } else {
        set({ isLoading: false });
      }

      // Listen for auth changes
      supabase.auth.onAuthStateChange(async (_event: any, session: any) => {
        if (session?.user) {
          const user = await syncUserWithBackend(session.user, session.access_token);
          set({
            user,
            isAuthenticated: !!user,
          });
        } else {
          set({
            user: null,
            isAuthenticated: false,
          });
        }
      });
    } catch (error) {
      set({ isLoading: false });
    }
  },

  login: async (email: string, password: string) => {
    try {
      set({ isLoading: true, error: null });
      const { data, error } = await supabase.auth.signInWithPassword({
        email,
        password,
      });

      if (error) throw error;

      const user = await syncUserWithBackend(data.user, data.session?.access_token);

      set({
        user,
        isAuthenticated: !!user,
        isLoading: false,
      });
    } catch (error: any) {
      set({
        error: error.message || 'Login failed',
        isLoading: false,
      });
      throw error;
    }
  },

  register: async (data: { email: string; username: string; password: string }): Promise<{ requiresConfirmation: boolean }> => {
    try {
      set({ isLoading: true, error: null, needsEmailConfirmation: false });
      const { data: authData, error } = await supabase.auth.signUp({
        email: data.email,
        password: data.password,
        options: {
          data: {
            username: data.username,
          },
        },
      });

      if (error) throw error;

      // Check if email confirmation is required
      // If session is null, email confirmation is needed
      if (!authData.session) {
        set({
          isLoading: false,
          needsEmailConfirmation: true,
        });
        return { requiresConfirmation: true };
      }

      // User was auto-confirmed (if email confirmation is disabled in Supabase)
      const user = await syncUserWithBackend(
        authData.user,
        authData.session?.access_token,
        data.username
      );

      set({
        user,
        isAuthenticated: !!user,
        isLoading: false,
      });
      return { requiresConfirmation: false };
    } catch (error: any) {
      set({
        error: error.message || 'Registration failed',
        isLoading: false,
      });
      throw error;
    }
  },

  resendConfirmationEmail: async (email: string) => {
    try {
      set({ isLoading: true, error: null });
      const { error } = await supabase.auth.resend({
        type: 'signup',
        email,
      });

      if (error) throw error;
      set({ isLoading: false });
    } catch (error: any) {
      set({
        error: error.message || 'Failed to resend confirmation email',
        isLoading: false,
      });
      throw error;
    }
  },

  logout: async () => {
    try {
      await supabase.auth.signOut();
    } catch (error) {
      console.error('Logout error:', error);
    } finally {
      set({ user: null, isAuthenticated: false });
    }
  },

  checkAuth: async () => {
    const { data: { session } } = await supabase.auth.getSession();
    if (session?.user) {
      const user = await syncUserWithBackend(session.user, session.access_token);
      set({
        user,
        isAuthenticated: !!user,
        isLoading: false,
      });
    } else {
      set({
        user: null,
        isAuthenticated: false,
        isLoading: false,
      });
    }
  },

  updateProfile: async (data) => {
    try {
      // Update Supabase user metadata
      const { error } = await supabase.auth.updateUser({
        data: {
          display_name: data.displayName,
          avatar_url: data.avatarUrl,
        },
      });

      if (error) throw error;

      // Update backend user
      const response = await userApi.updateProfile(data);
      set({ user: { ...get().user!, ...response.data.user } });
    } catch (error) {
      throw error;
    }
  },

  updateStatus: async (status) => {
    try {
      await userApi.updateStatus(status);
      set({ user: { ...get().user!, status } });
    } catch (error) {
      throw error;
    }
  },
}));

// Aliases for backward compatibility
export const login = async (email: string, password: string) => {
  const store = useAuthStore.getState();
  return store.login(email, password);
};

export const register = async (data: { email: string; username: string; password: string }) => {
  const store = useAuthStore.getState();
  return store.register(data);
};

export const checkAuth = async () => {
  const store = useAuthStore.getState();
  return store.checkAuth();
};
