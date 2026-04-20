-- =============================================================================
-- CLASSIC WEB CHAT SERVER - INITIAL SCHEMA
-- Database: PostgreSQL 14+
-- Created: 2025-04-18
-- Version: 1.0.0
-- =============================================================================

-- =============================================================================
-- SETUP
-- =============================================================================
SET statement_timeout = 0;
SET lock_timeout = 0;
SET idle_in_transaction_session_timeout = 0;
SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;
SELECT pg_catalog.set_config('search_path', '', false);
SET check_function_bodies = false;
SET xmloption = content;
SET client_min_messages = warning;
SET row_security = off;

-- =============================================================================
-- CREATE EXTENSIONS
-- =============================================================================
CREATE EXTENSION IF NOT EXISTS pgcrypto WITH SCHEMA public;
COMMENT ON EXTENSION pgcrypto IS 'cryptographic functions';

-- =============================================================================
-- ENUM TYPES
-- =============================================================================
CREATE TYPE "UserStatus" AS ENUM ('ONLINE', 'AFK', 'OFFLINE', 'DO_NOT_DISTURB', 'INVISIBLE');
COMMENT ON TYPE "UserStatus" IS 'User online status for presence system';

CREATE TYPE "FriendStatus" AS ENUM ('PENDING', 'ACCEPTED', 'REJECTED', 'BLOCKED');
COMMENT ON TYPE "FriendStatus" IS 'Friend request status';

CREATE TYPE "RoomRole" AS ENUM ('OWNER', 'ADMIN', 'MODERATOR', 'MEMBER', 'GUEST');
COMMENT ON TYPE "RoomRole" IS 'User role within a room';

CREATE TYPE "MessageType" AS ENUM ('TEXT', 'IMAGE', 'FILE', 'AUDIO', 'VIDEO', 'SYSTEM', 'ANNOUNCEMENT');
COMMENT ON TYPE "MessageType" IS 'Message content type';

-- =============================================================================
-- USER MODEL
-- =============================================================================
CREATE TABLE "User" (
    "id" TEXT NOT NULL,
    "username" VARCHAR(50) NOT NULL,
    "email" VARCHAR(255) NOT NULL,
    "passwordHash" VARCHAR(255) NOT NULL,
    "displayName" VARCHAR(100),
    "avatarUrl" TEXT,
    "status" "UserStatus" NOT NULL DEFAULT 'OFFLINE',
    "lastSeen" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);

-- User indexes
CREATE UNIQUE INDEX "User_username_key" ON "User"("username");
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");
CREATE INDEX "User_status_idx" ON "User"("status");
CREATE INDEX "User_lastSeen_idx" ON "User"("lastSeen");
CREATE INDEX "User_createdAt_idx" ON "User"("createdAt");

COMMENT ON TABLE "User" IS 'User accounts with authentication';
COMMENT ON COLUMN "User"."passwordHash" IS 'Bcrypt hash with cost factor 10';
COMMENT ON COLUMN "User"."avatarUrl" IS 'URL to avatar image';

-- =============================================================================
-- SESSION MODEL
-- =============================================================================
CREATE TABLE "Session" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "token" VARCHAR(512) NOT NULL,
    "refreshToken" VARCHAR(512) NOT NULL,
    "browserInfo" VARCHAR(255),
    "ipAddress" VARCHAR(45),
    "expiresAt" TIMESTAMPTZ(6) NOT NULL,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lastActivity" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "revokedAt" TIMESTAMPTZ(6),

    CONSTRAINT "Session_pkey" PRIMARY KEY ("id")
);

-- Session indexes
CREATE UNIQUE INDEX "Session_token_key" ON "Session"("token");
CREATE UNIQUE INDEX "Session_refreshToken_key" ON "Session"("refreshToken");
CREATE INDEX "Session_userId_idx" ON "Session"("userId");
CREATE INDEX "Session_expiresAt_idx" ON "Session"("expiresAt");
CREATE INDEX "Session_revokedAt_idx" ON "Session"("revokedAt");

-- Session foreign keys
ALTER TABLE "Session" ADD CONSTRAINT "Session_userId_fkey"
    FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

COMMENT ON TABLE "Session" IS 'Active user sessions';
COMMENT ON COLUMN "Session"."revokedAt" IS 'When session was manually revoked';

-- =============================================================================
-- FRIEND MODEL
-- =============================================================================
CREATE TABLE "Friend" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "friendId" TEXT NOT NULL,
    "status" "FriendStatus" NOT NULL DEFAULT 'PENDING',
    "requestText" VARCHAR(500),
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "Friend_pkey" PRIMARY KEY ("id")
);

-- Friend indexes
CREATE UNIQUE INDEX "Friend_userId_friendId_key" ON "Friend"("userId", "friendId");
CREATE INDEX "Friend_userId_idx" ON "Friend"("userId");
CREATE INDEX "Friend_friendId_idx" ON "Friend"("friendId");
CREATE INDEX "Friend_status_idx" ON "Friend"("status");

-- Friend foreign keys
ALTER TABLE "Friend" ADD CONSTRAINT "Friend_userId_fkey"
    FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "Friend" ADD CONSTRAINT "Friend_friendId_fkey"
    FOREIGN KEY ("friendId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Prevent self-friendship
ALTER TABLE "Friend" ADD CONSTRAINT "Friend_prevent_self"
    CHECK ("userId" != "friendId");

COMMENT ON TABLE "Friend" IS 'Bidirectional friendship relationships';
COMMENT ON COLUMN "Friend"."requestText" IS 'Optional message with friend request';

-- =============================================================================
-- BLOCK MODEL
-- =============================================================================
CREATE TABLE "Block" (
    "id" TEXT NOT NULL,
    "blockerId" TEXT NOT NULL,
    "blockedId" TEXT NOT NULL,
    "reason" VARCHAR(255),
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Block_pkey" PRIMARY KEY ("id")
);

-- Block indexes
CREATE UNIQUE INDEX "Block_blockerId_blockedId_key" ON "Block"("blockerId", "blockedId");
CREATE INDEX "Block_blockerId_idx" ON "Block"("blockerId");
CREATE INDEX "Block_blockedId_idx" ON "Block"("blockedId");

-- Block foreign keys
ALTER TABLE "Block" ADD CONSTRAINT "Block_blockerId_fkey"
    FOREIGN KEY ("blockerId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "Block" ADD CONSTRAINT "Block_blockedId_fkey"
    FOREIGN KEY ("blockedId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Prevent self-blocking
ALTER TABLE "Block" ADD CONSTRAINT "Block_prevent_self"
    CHECK ("blockerId" != "blockedId");

COMMENT ON TABLE "Block" IS 'User blocking relationships';

-- =============================================================================
-- ROOM MODEL
-- =============================================================================
CREATE TABLE "Room" (
    "id" TEXT NOT NULL,
    "name" VARCHAR(100) NOT NULL,
    "description" VARCHAR(500),
    "isPrivate" BOOLEAN NOT NULL DEFAULT false,
    "isArchived" BOOLEAN NOT NULL DEFAULT false,
    "ownerId" TEXT NOT NULL,
    "maxMembers" INTEGER DEFAULT 100,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "Room_pkey" PRIMARY KEY ("id")
);

-- Room indexes
CREATE UNIQUE INDEX "Room_name_key" ON "Room"("name");
CREATE INDEX "Room_isPrivate_idx" ON "Room"("isPrivate");
CREATE INDEX "Room_isArchived_idx" ON "Room"("isArchived");
CREATE INDEX "Room_createdAt_idx" ON "Room"("createdAt");

-- Room foreign keys
ALTER TABLE "Room" ADD CONSTRAINT "Room_ownerId_fkey"
    FOREIGN KEY ("ownerId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

COMMENT ON TABLE "Room" IS 'Chat rooms - can be public or private';
COMMENT ON COLUMN "Room"."maxMembers" IS 'NULL = unlimited';

-- =============================================================================
-- ROOMMEMBER MODEL
-- =============================================================================
CREATE TABLE "RoomMember" (
    "id" TEXT NOT NULL,
    "roomId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "role" "RoomRole" NOT NULL DEFAULT 'MEMBER',
    "joinedAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lastReadAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "mutedUntil" TIMESTAMPTZ(6),

    CONSTRAINT "RoomMember_pkey" PRIMARY KEY ("id")
);

-- RoomMember indexes
CREATE UNIQUE INDEX "RoomMember_roomId_userId_key" ON "RoomMember"("roomId", "userId");
CREATE INDEX "RoomMember_roomId_idx" ON "RoomMember"("roomId");
CREATE INDEX "RoomMember_userId_idx" ON "RoomMember"("userId");

-- RoomMember foreign keys
ALTER TABLE "RoomMember" ADD CONSTRAINT "RoomMember_roomId_fkey"
    FOREIGN KEY ("roomId") REFERENCES "Room"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "RoomMember" ADD CONSTRAINT "RoomMember_userId_fkey"
    FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

COMMENT ON TABLE "RoomMember" IS 'Many-to-many with roles';
COMMENT ON COLUMN "RoomMember"."lastReadAt" IS 'For unread message count';
COMMENT ON COLUMN "RoomMember"."mutedUntil" IS 'User muted until this time';

-- =============================================================================
-- ROOMBAN MODEL
-- =============================================================================
CREATE TABLE "RoomBan" (
    "id" TEXT NOT NULL,
    "roomId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "bannedBy" TEXT NOT NULL,
    "reason" VARCHAR(500),
    "bannedAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expiresAt" TIMESTAMPTZ(6),
    "isUnbanned" BOOLEAN NOT NULL DEFAULT false,
    "unbannedAt" TIMESTAMPTZ(6),

    CONSTRAINT "RoomBan_pkey" PRIMARY KEY ("id")
);

-- RoomBan indexes
CREATE UNIQUE INDEX "RoomBan_roomId_userId_key" ON "RoomBan"("roomId", "userId");
CREATE INDEX "RoomBan_roomId_idx" ON "RoomBan"("roomId");
CREATE INDEX "RoomBan_userId_idx" ON "RoomBan"("userId");
CREATE INDEX "RoomBan_expiresAt_idx" ON "RoomBan"("expiresAt");

-- RoomBan foreign keys
ALTER TABLE "RoomBan" ADD CONSTRAINT "RoomBan_roomId_fkey"
    FOREIGN KEY ("roomId") REFERENCES "Room"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "RoomBan" ADD CONSTRAINT "RoomBan_userId_fkey"
    FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "RoomBan" ADD CONSTRAINT "RoomBan_bannedBy_fkey"
    FOREIGN KEY ("bannedBy") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

COMMENT ON TABLE "RoomBan" IS 'Room-level bans with expiration';
COMMENT ON COLUMN "RoomBan"."expiresAt" IS 'NULL = permanent ban';

-- =============================================================================
-- MESSAGE MODEL
-- =============================================================================
CREATE TABLE "Message" (
    "id" TEXT NOT NULL,
    "roomId" TEXT NOT NULL,
    "senderId" TEXT NOT NULL,
    "content" TEXT NOT NULL,
    "type" "MessageType" NOT NULL DEFAULT 'TEXT',
    "isDeleted" BOOLEAN NOT NULL DEFAULT false,
    "deletedAt" TIMESTAMPTZ(6),
    "deletedBy" TEXT,
    "replyToId" TEXT,
    "editedAt" TIMESTAMPTZ(6),
    "editCount" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "Message_pkey" PRIMARY KEY ("id")
);

-- Message indexes
CREATE INDEX "Message_roomId_createdAt_idx" ON "Message"("roomId", "createdAt");
CREATE INDEX "Message_senderId_idx" ON "Message"("senderId");
CREATE INDEX "Message_roomId_isDeleted_createdAt_idx" ON "Message"("roomId", "isDeleted", "createdAt");
CREATE INDEX "Message_replyToId_idx" ON "Message"("replyToId");
CREATE INDEX "Message_type_idx" ON "Message"("type");

-- Message foreign keys
ALTER TABLE "Message" ADD CONSTRAINT "Message_roomId_fkey"
    FOREIGN KEY ("roomId") REFERENCES "Room"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "Message" ADD CONSTRAINT "Message_senderId_fkey"
    FOREIGN KEY ("senderId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "Message" ADD CONSTRAINT "Message_replyToId_fkey"
    FOREIGN KEY ("replyToId") REFERENCES "Message"("id") ON DELETE SET NULL ON UPDATE CASCADE;

COMMENT ON TABLE "Message" IS 'Chat messages with soft delete';
COMMENT ON COLUMN "Message"."isDeleted" IS 'Soft delete flag';
COMMENT ON COLUMN "Message"."editCount" IS 'Number of edits made';

-- =============================================================================
-- FILE MODEL
-- =============================================================================
CREATE TABLE "File" (
    "id" TEXT NOT NULL,
    "messageId" TEXT,
    "uploadedBy" TEXT NOT NULL,
    "filename" VARCHAR(255) NOT NULL,
    "originalName" VARCHAR(255) NOT NULL,
    "mimeType" VARCHAR(100) NOT NULL,
    "size" INTEGER NOT NULL,
    "path" TEXT NOT NULL,
    "comment" VARCHAR(500),
    "width" INTEGER,
    "height" INTEGER,
    "metadata" JSONB,
    "isPublic" BOOLEAN NOT NULL DEFAULT false,
    "downloadCount" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "File_pkey" PRIMARY KEY ("id")
);

-- File indexes
CREATE INDEX "File_uploadedBy_idx" ON "File"("uploadedBy");
CREATE INDEX "File_messageId_idx" ON "File"("messageId");
CREATE INDEX "File_mimeType_idx" ON "File"("mimeType");
CREATE INDEX "File_createdAt_idx" ON "File"("createdAt");
CREATE INDEX "File_isPublic_idx" ON "File"("isPublic");

-- File foreign keys
ALTER TABLE "File" ADD CONSTRAINT "File_messageId_fkey"
    FOREIGN KEY ("messageId") REFERENCES "Message"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "File" ADD CONSTRAINT "File_uploadedBy_fkey"
    FOREIGN KEY ("uploadedBy") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

COMMENT ON TABLE "File" IS 'Uploaded file metadata';
COMMENT ON COLUMN "File"."size" IS 'Size in bytes';
COMMENT ON COLUMN "File"."metadata" IS 'Additional metadata as JSON';

-- =============================================================================
-- TRIGGERS FOR updatedAt COLUMN
-- =============================================================================
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW."updatedAt" = CURRENT_TIMESTAMP;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER update_user_updated_at
    BEFORE UPDATE ON "User"
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_session_updated_at
    BEFORE UPDATE ON "Session"
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_friend_updated_at
    BEFORE UPDATE ON "Friend"
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_room_updated_at
    BEFORE UPDATE ON "Room"
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_message_updated_at
    BEFORE UPDATE ON "Message"
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- =============================================================================
-- FUTURE MIGRATIONS - Placeholder for subsequent changes
-- =============================================================================
-- Each change should be in a new file: YYYYMMDDHHMMSS_description.sql
-- Example: 20250419000000_add_user_preferences.sql

-- =============================================================================
-- END OF INITIAL SCHEMA
-- =============================================================================
