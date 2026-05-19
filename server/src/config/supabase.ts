import { createClient, SupabaseClientOptions } from '@supabase/supabase-js';
import WebSocket from 'ws';
import dotenv from 'dotenv';

dotenv.config();

const supabaseUrl = process.env.SUPABASE_URL || '';
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY || '';
const supabaseAnonKey = process.env.SUPABASE_ANON_KEY || '';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const wsTransport = WebSocket as any;

// Create Supabase clients
// Service role client for admin operations
export const supabase = supabaseUrl && supabaseServiceKey
  ? createClient(supabaseUrl, supabaseServiceKey, {
      auth: {
        autoRefreshToken: false,
        persistSession: false,
      },
      realtime: {
        transport: wsTransport,
      },
    } as SupabaseClientOptions<'public'>)
  : null;

// Anon key client for JWT verification
export const supabaseAuth = supabaseUrl && supabaseAnonKey
  ? createClient(supabaseUrl, supabaseAnonKey, {
      auth: {
        autoRefreshToken: false,
        persistSession: false,
      },
      realtime: {
        transport: wsTransport,
      },
    } as SupabaseClientOptions<'public'>)
  : null;

if (!supabaseUrl || !supabaseServiceKey) {
  console.warn('⚠️ Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY');
  console.warn('   Auth features may not work correctly');
}

// Helper to verify JWT token
export const verifySupabaseToken = async (token: string) => {
  if (!supabaseAuth) {
    throw new Error('Supabase not configured');
  }

  const { data: { user }, error } = await supabaseAuth.auth.getUser(token);

  if (error || !user) {
    throw error || new Error('Invalid token');
  }

  return user;
};
