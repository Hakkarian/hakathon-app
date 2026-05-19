import { create } from 'zustand';
import { supabase, isSupabaseConfigured } from '../lib/supabase';
import type { User, Session } from '@supabase/supabase-js';

interface AuthState {
  user: User | null;
  session: Session | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  error: string | null;

  // Actions
  initialize: () => Promise<void>;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (email: string, password: string, username: string) => Promise<void>;
  signOut: () => Promise<void>;
  updateProfile: (data: { displayName?: string; avatarUrl?: string }) => Promise<void>;
}

export const useSupabaseAuthStore = create<AuthState>((set, get) => ({
  user: null,
  session: null,
  isAuthenticated: false,
  isLoading: true,
  error: null,

  initialize: async () => {
    if (!isSupabaseConfigured) {
      console.warn('Supabase not configured — auth features disabled');
      set({ isLoading: false });
      return;
    }
    try {
      // Get initial session
      const { data: { session } } = await supabase.auth.getSession();
      set({
        session,
        user: session?.user ?? null,
        isAuthenticated: !!session,
        isLoading: false,
      });

      // Listen for auth changes
      supabase.auth.onAuthStateChange((_event: any, session: any) => {
        set({
          session,
          user: session?.user ?? null,
          isAuthenticated: !!session,
        });
      });
    } catch (error) {
      set({ isLoading: false });
    }
  },

  signIn: async (email: string, password: string) => {
    try {
      set({ isLoading: true, error: null });
      const { data, error } = await supabase.auth.signInWithPassword({
        email,
        password,
      });

      if (error) throw error;

      // Create/update user in your backend
      await syncUserWithBackend(data.user, data.session?.access_token);

      set({
        user: data.user,
        session: data.session,
        isAuthenticated: true,
        isLoading: false,
      });
    } catch (error: any) {
      set({
        error: error.message || 'Sign in failed',
        isLoading: false,
      });
      throw error;
    }
  },

  signUp: async (email: string, password: string, username: string) => {
    try {
      set({ isLoading: true, error: null });
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          data: {
            username,
          },
        },
      });

      if (error) throw error;

      // Create user in your backend
      await syncUserWithBackend(data.user, data.session?.access_token, username);

      set({
        user: data.user,
        session: data.session,
        isAuthenticated: !!data.session,
        isLoading: false,
      });
    } catch (error: any) {
      set({
        error: error.message || 'Sign up failed',
        isLoading: false,
      });
      throw error;
    }
  },

  signOut: async () => {
    try {
      await supabase.auth.signOut();
      // Clear chat storage on logout
      localStorage.removeItem('chat-storage');
      set({
        user: null,
        session: null,
        isAuthenticated: false,
      });
      window.location.href = '/login';
    } catch (error) {
      console.error('Sign out error:', error);
    }
  },

  updateProfile: async (data) => {
    try {
      const { error } = await supabase.auth.updateUser({
        data: {
          display_name: data.displayName,
          avatar_url: data.avatarUrl,
        },
      });

      if (error) throw error;

      // Update backend user
      const token = get().session?.access_token;
      if (token) {
        await fetch('/api/users/me', {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify(data),
        });
      }
    } catch (error) {
      throw error;
    }
  },
}));

// Helper to sync user with your backend
async function syncUserWithBackend(
  user: User | null,
  token: string | undefined,
  username?: string
) {
  if (!token) return;

  try {
    await fetch('/api/auth/supabase-callback', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        id: user?.id,
        email: user?.email,
        username: username || user?.user_metadata?.username,
      }),
    });
  } catch (error) {
    console.error('Failed to sync user with backend:', error);
  }
}
