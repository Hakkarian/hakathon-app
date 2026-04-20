# Classic Web Chat Server - Database Setup Guide

## Overview

This guide covers the complete database setup for the Classic Web Chat Server using **Prisma** and **PostgreSQL**.

## Prerequisites

- PostgreSQL 14+ installed
- Node.js 18+
- npm or yarn

## Quick Start

### 1. Set Up Environment Variables

```bash
cp .env.example .env
# Edit .env with your database credentials
```

### 2. Create Database

```bash
# Connect to PostgreSQL
psql -U postgres

# Create database
CREATE DATABASE chat_db OWNER chat_user;

# Grant privileges
GRANT ALL PRIVILEGES ON DATABASE chat_db TO chat_user;
```

### 3. Run Migrations

```bash
# Apply initial migration
npm run db:migrate -- --name init

# Or apply existing migrations
npm run db:migrate:deploy
```

### 4. Generate Prisma Client

```bash
npm run db:generate
```

### 5. Seed Database

```bash
npm run db:seed
```

## Migration Commands

| Command | Description |
|---------|-------------|
| `npm run db:generate` | Generate Prisma Client from schema |
| `npm run db:migrate` | Create and apply migrations in dev |
| `npm run db:migrate:create` | Create migration without applying |
| `npm run db:migrate:status` | Check migration status |
| `npm run db:migrate:reset` | Reset all migrations (destructive!) |
| `npm run db:migrate:deploy` | Apply migrations in production |
| `npm run db:push` | Directly push schema changes (dev) |
| `npm run db:seed` | Run seed script |
| `npm run db:studio` | Open Prisma Studio GUI |

## Database Schema

### Models

```
User
├── id (PK)
├── username (unique)
├── email (unique)
├── passwordHash
├── displayName
├── avatarUrl
├── status (enum)
├── lastSeen
├── createdAt
└── updatedAt
├── Relations: sentMessages[], friends[], friendsOf[], blockedUsers[], blockedBy[], roomMemberships[], files[], sessions[], ownedRooms[], bansExecuted[]

Session
├── id (PK)
├── userId (FK)
├── token (unique)
├── refreshToken (unique)
├── browserInfo
├── ipAddress
├── expiresAt
├── createdAt
├── lastActivity
└── revokedAt

Friend
├── id (PK)
├── userId (FK)
├── friendId (FK)
├── status (enum)
├── requestText
├── createdAt
└── updatedAt

Block
├── id (PK)
├── blockerId (FK)
├── blockedId (FK)
├── reason
└── createdAt

Room
├── id (PK)
├── name (unique)
├── description
├── isPrivate
├── isArchived
├── ownerId (FK)
├── maxMembers
├── createdAt
└── updatedAt
├── Relations: messages[], members[], bans[], owner (FK)

RoomMember
├── id (PK)
├── roomId (FK)
├── userId (FK)
├── role (enum)
├── joinedAt
├── lastReadAt
└── mutedUntil

RoomBan
├── id (PK)
├── roomId (FK)
├── userId (FK)
├── bannedBy (FK)
├── reason
├── bannedAt
├── expiresAt
├── isUnbanned
└── unbannedAt

Message
├── id (PK)
├── roomId (FK)
├── senderId (FK)
├── content
├── type (enum)
├── isDeleted
├── deletedAt
├── deletedBy
├── replyToId (FK, self)
├── editedAt
├── editCount
├── createdAt
└── updatedAt
├── Relations: room, sender, replyTo, replies[], files[]

File
├── id (PK)
├── messageId (FK, nullable)
├── uploadedBy (FK)
├── filename
├── originalName
├── mimeType
├── size
├── path
├── comment
├── width
├── height
├── metadata (JSON)
├── isPublic
├── downloadCount
└── createdAt
```

### Enums

```typescript
enum UserStatus {
  ONLINE
  AFK
  OFFLINE
  DO_NOT_DISTURB
  INVISIBLE
}

enum FriendStatus {
  PENDING
  ACCEPTED
  REJECTED
  BLOCKED
}

enum RoomRole {
  OWNER
  ADMIN
  MODERATOR
  MEMBER
  GUEST
}

enum MessageType {
  TEXT
  IMAGE
  FILE
  AUDIO
  VIDEO
  SYSTEM
  ANNOUNCEMENT
}
```

## Indexes

All models have carefully selected indexes for performance:

### User
- `username` - unique constraint
- `email` - unique constraint
- `status` - for online user queries
- `lastSeen` - for sorting by activity
- `createdAt` - for pagination

### Message
- `roomId + createdAt` - for paginating room messages
- `roomId + isDeleted + createdAt` - for non-deleted messages
- `senderId` - for user message history
- `replyToId` - for reply threading

### Room
- `isPrivate` - for public room listings
- `isPrivate + createdAt` - for sorted public rooms

### Session
- `userId` - for user session queries
- `token` - for authentication lookups
- `expiresAt` - for cleanup queries

## Connection Pooling

Configured in `src/config/database.ts`:

```typescript
const poolConfig = {
  min: 5,      // Minimum connections
  max: 20,     // Maximum connections
  timeout: 30, // Seconds to wait for connection
  idleTimeout: 300000, // Milliseconds before idle connection closes
};
```

These can be overridden via environment variables:

```env
DATABASE_POOL_MIN=5
DATABASE_POOL_MAX=20
DATABASE_POOL_TIMEOUT=30
DATABASE_IDLE_TIMEOUT=300000
```

## Soft Delete

The database client middleware implements soft delete for applicable models:

- **Models**: Message, Room
- **Behavior**:
  - `delete()` sets `isDeleted=true` instead of removing
  - `find*()` automatically filters out deleted records
  - `count()` excludes deleted records

## Common Queries

### Get room messages with pagination

```typescript
const messages = await prisma.message.findMany({
  where: { roomId, isDeleted: false },
  orderBy: { createdAt: 'desc' },
  take: 50,
  skip: (page - 1) * 50,
  include: {
    sender: {
      select: { id, username, displayName, avatarUrl },
    },
    replyTo: {
      include: {
        sender: {
          select: { id, username },
        },
      },
    },
  },
});
```

### Get user's friends

```typescript
const friends = await prisma.friend.findMany({
  where: {
    userId: currentUserId,
    status: 'ACCEPTED',
  },
  include: {
    friend: {
      select: { id, username, displayName, status, lastSeen },
    },
  },
});
```

### Get room members with roles

```typescript
const members = await prisma.roomMember.findMany({
  where: { roomId },
  include: {
    user: {
      select: { id, username, displayName, avatarUrl, status },
    },
  },
  orderBy: {
    role: 'asc', // OWNER first, then ADMIN, etc.
  },
});
```

### Get user's rooms with unread count

```typescript
const roomsWithUnread = await prisma.room.findMany({
  where: {
    members: {
      some: { userId },
    },
    isArchived: false,
  },
  include: {
    members: {
      where: { userId },
      select: { lastReadAt },
    },
    _count: {
      select: {
        messages: {
          where: {
            createdAt: {
              gt: members[0]?.lastReadAt || new Date(0),
            },
          },
        },
      },
    },
  },
});
```

## Performance Recommendations

1. **Always use indexes in WHERE clauses**
2. **Limit result sets** - use `take` with reasonable limits
3. **Use `select` to limit fields** returned
4. **Use `include` sparingly** - only fetch related data you need
5. **Batch operations** when possible with `createMany`, `updateMany`
6. **Consider caching** frequently accessed data

## Troubleshooting

### Migration fails

```bash
# Reset and reapply
npm run db:migrate:reset

# Or push directly (dev only)
npm run db:push
```

### Connection issues

```bash
# Check PostgreSQL is running
pg_isready -h localhost -p 5432

# Test connection
psql postgresql://user:pass@localhost:5432/dbname
```

### Type errors after migration

```bash
# Regenerate Prisma client
npm run db:generate
```

## Database Migrations Workflow

### Development

1. Modify `prisma/schema.prisma`
2. Run `npm run db:migrate -- --name feature_name`
3. Review generated migration SQL
4. Run `npm run db:seed` if needed
5. Verify with Prisma Studio: `npm run db:studio`

### Staging/Production

1. Ensure migrations are committed
2. Run `npm run db:migrate:deploy`
3. Never use `db push` in production
4. Back up database before migrations

## Seed Data

The seed script creates:

- **9 users** with different statuses
- **5 rooms** (3 public, 2 private)
- **Friendships** between users
- **Room memberships** with various roles
- **20+ messages** across rooms
- **Sample files** attached to messages
- **Active sessions**
- **Ban records**

Test login credentials:
- Admin: `admin` / `admin123`
- All others: `[username]` / `password123`

## Support

For issues or questions:
1. Check Prisma documentation: https://www.prisma.io/docs
2. Review PostgreSQL logs: `/var/log/postgresql/`
3. Open an issue with migration error logs
