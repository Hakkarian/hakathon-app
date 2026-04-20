# Supabase Auth Migration Guide

## Overview
Replace custom JWT auth with Supabase Auth while keeping Prisma ORM for chat data.

## Setup Steps

### 1. Create Supabase Project
1. Go to https://supabase.com/dashboard
2. Create new project
3. Get Project URL and Anon Key (Settings > API)
4. Enable Email provider (Authentication > Providers > Email)

### 2. Environment Variables

Add to `client/.env`:
```
VITE_SUPABASE_URL=https://your-project.supabase.co
VITE_SUPABASE_ANON_KEY=your-anon-key
```

Add to `server/.env`:
```
SUPABASE_JWT_SECRET=your-jwt-secret-from-settings
```

### 3. Database Schema Updates

Run in Supabase SQL Editor:

```sql
-- Enable RLS on your tables
ALTER TABLE "User" ENABLE ROW LEVEL SECURITY;

-- Policy: Users can read their own data
CREATE POLICY "Users can read own data" ON "User"
  FOR SELECT USING (auth.uid()::text = id);
```

### 4. Client Changes

Created files:
- `client/src/lib/supabase.ts` - Supabase client
- `client/src/store/supabaseAuthStore.ts` - New auth store
- `client/src/components/auth/SupabaseAuth.tsx` - Auth UI component

Modified files:
- `client/src/services/api.ts` - Add Supabase token to requests

### 5. Server Changes

Install:
```bash
cd server && npm install @supabase/supabase-js
```

Create `server/src/config/supabase.ts`:
```typescript
import { createClient } from '@supabase/supabase-js';

export const supabase = createClient(
  process.env.SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_KEY!
);
```

Update auth middleware to verify Supabase JWT.

## Usage

### Login
```typescript
import { useSupabaseAuthStore } from '@/store/supabaseAuthStore';

const { signIn } = useSupabaseAuthStore();
await signIn(email, password);
```

### Get current user
```typescript
const { user, session } = useSupabaseAuthStore();
```

### Protected API calls
API interceptor automatically adds Supabase token to requests.

## User Flow

1. User registers/logs in via Supabase Auth
2. Supabase creates user in `auth.users` table
3. Your app creates corresponding user in Prisma database
4. JWT token from Supabase is used for API authentication
5. Server verifies token with Supabase JWT secret
