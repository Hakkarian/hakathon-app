# Product Requirements Document (PRD)
# Classic Web Chat Server

**Version:** 1.0.0  
**Date:** 2026-04-18  
**Status:** Draft  
**Author:** Axiom PRD Engineer

---

## Table of Contents

1. [Introduction](#1-introduction)
2. [Overview](#2-overview)
3. [User Stories](#3-user-stories)
4. [Functional Requirements](#4-functional-requirements)
5. [Non-Functional Requirements](#5-non-functional-requirements)
6. [Technical Requirements](#6-technical-requirements)
7. [UI/UX Specifications](#7-uiux-specifications)
8. [Data Models](#8-data-models)
9. [API Specifications](#9-api-specifications)
10. [Acceptance Criteria](#10-acceptance-criteria)
11. [Milestones](#11-milestones)
12. [Risks and Mitigations](#12-risks-and-mitigations)

---

## 1. Introduction

### 1.1 Purpose

This document provides detailed product requirements for the Classic Web Chat Server implementation. It bridges the architectural vision defined in the ARD with concrete implementation specifications.

### 1.2 Scope

This PRD covers:
- Complete feature specifications
- API contract definitions
- UI/UX detailed designs
- Database schema
- Authentication flows
- Real-time communication protocols

### 1.3 Stakeholders

- Developers (backend and frontend)
- QA Engineers
- DevOps Engineers
- Product Manager

---

## 2. Overview

### 2.1 Product Summary

The Classic Web Chat Server is a real-time messaging application with a traditional IRC-like interface. It supports public and private chat rooms, personal messaging between friends, file sharing, and presence awareness.

### 2.2 Key Features

1. **User Authentication**: Registration, login, password reset, account deletion
2. **Presence System**: Online/AFK/Offline states with multi-tab coordination
3. **Friends System**: Friend requests, blocking, personal messaging
4. **Chat Rooms**: Public and private rooms with role-based permissions
5. **Messaging**: Text, emoji, file attachments with HTML5 interface
6. **Notifications**: Real-time unread indicators

### 2.3 Tech Stack Alignment

Per project_decisions.md:
- Backend: Node.js + Express.js
- Database: SQLite (dev) / PostgreSQL (prod)
- Real-time: Socket.IO
- Frontend: Vanilla JS + Web Components
- Auth: JWT with refresh tokens
- Storage: Local filesystem

---

## 3. User Stories

### 3.1 Authentication (US-AUTH-001 to US-AUTH-005)

### 3.2 Presence (US-PRES-001 to US-PRES-003)

### 3.3 Contacts (US-CONT-001 to US-CONT-005)

### 3.4 Rooms (US-ROOM-001 to US-ROOM-007)

### 3.5 Messaging (US-MSG-001 to US-MSG-006)

### 3.6 Attachments (US-ATT-001 to US-ATT-004)

### 3.7 Notifications (US-NOTIF-001 to US-NOTIF-002)

*See ARD.md Section 3 for complete user stories*

---

## 4. Functional Requirements

### 4.1 User Accounts and Authentication

#### FR-AUTH-001: User Registration
**Priority:** P0

**Requirements:**
- Accept user email, password, and username
- Email must be unique across system
- Username must be unique and immutable
- Password requirements:
  - Minimum 8 characters
  - At least one uppercase letter
  - At least one lowercase letter
  - At least one number
  - At least one special character
- Store password hashed with bcrypt (12 rounds)
- Return 201 Created on success
- Return 409 Conflict on duplicate email/username
- Return 400 Bad Request on validation failure

**API Endpoint:**
```
POST /api/auth/register
Content-Type: application/json

Request:
{
  "email": "user@example.com",
  "password": "SecurePass123!",
  "username": "johndoe"
}

Response 201:
{
  "id": "uuid",
  "username": "johndoe",
  "email": "user@example.com",
  "created_at": "2026-04-18T10:00:00Z"
}

Response 409:
{
  "error": "EMAIL_EXISTS|USERNAME_EXISTS",
  "message": "Detailed error message"
}
```

#### FR-AUTH-002: User Login
**Priority:** P0

**Requirements:**
- Accept email and password
- Verify password against bcrypt hash
- Generate JWT access token (15 min expiry)
- Generate refresh token (7 days expiry)
- Store refresh token hash in database
- Return tokens in HTTP-only cookies
- Return user info without sensitive data

**API Endpoint:**
```
POST /api/auth/login
Content-Type: application/json

Request:
{
  "email": "user@example.com",
  "password": "SecurePass123!",
  "remember_me": false // extends refresh token to 30 days
}

Response 200:
{
  "user": {
    "id": "uuid",
    "username": "johndoe",
    "display_name": "John Doe"
  },
  "session": {
    "browser": "Chrome 120",
    "ip": "192.168.1.1"
  }
}

Cookies:
- access_token (HTTP-only, Secure, SameSite=Strict)
- refresh_token (HTTP-only, Secure, SameSite=Strict)
```

#### FR-AUTH-003: Token Refresh
**Priority:** P0

**Requirements:**
- Accept refresh token from cookie
- Validate against stored hash
- Generate new access token
- Rotate refresh token (generate new, invalidate old)
- Return new tokens in cookies

**API Endpoint:**
```
POST /api/auth/refresh

Request: (refresh_token cookie)

Response 200:
- Sets new access_token and refresh_token cookies

Response 401:
{
  "error": "INVALID_REFRESH_TOKEN",
  "message": "Refresh token expired or invalid"
}
```

#### FR-AUTH-004: Password Reset
**Priority:** P1

**Requirements:**
- Accept email address
- Send reset email with secure token (24h expiry)
- Token single-use only
- Accept new password with same requirements as registration
- Invalidate all sessions after reset

**API Endpoints:**
```
POST /api/auth/forgot-password
Request: { "email": "user@example.com" }
Response 200: { "message": "Reset email sent if account exists" }

POST /api/auth/reset-password
Request: { "token": "reset-token", "new_password": "NewSecurePass123!" }
Response 200: { "message": "Password updated" }
```

#### FR-AUTH-005: Password Change
**Priority:** P1

**Requirements:**
- Require current password confirmation
- Validate new password meets requirements
- Must differ from current password
- Invalidate all other sessions (keep current)

**API Endpoint:**
```
PUT /api/auth/password
Authorization: Bearer {token}

Request:
{
  "current_password": "OldPass123!",
  "new_password": "NewSecurePass123!"
}

Response 200: { "message": "Password changed" }
```

#### FR-AUTH-006: Account Deletion
**Priority:** P1

**Requirements:**
- Require password confirmation
- Show clear warning about irreversible action
- Cascade delete:
  - User account (soft delete)
  - All owned rooms and their content
  - All messages in those rooms
  - All uploaded files in those rooms
  - All friendships involving user
- Keep blocked relationships (prevents re-registration loop)

**API Endpoint:**
```
DELETE /api/account
Authorization: Bearer {token}

Request:
{
  "password": "CurrentPass123!",
  "confirm": "DELETE MY ACCOUNT"
}

Response 200: { "message": "Account deleted" }
```

### 4.2 User Presence and Sessions

#### FR-PRES-001: Presence Tracking
**Priority:** P0

**Requirements:**
- States: online, afk, offline
- AFK triggered after 60 seconds of inactivity
- Inactivity tracked across ALL browser tabs
- Presence updates broadcast to friends

**Socket.IO Events:**
```javascript
// Client → Server
socket.emit('presence', { status: 'online' });
socket.emit('activity'); // resets AFK timer

// Server → Client
socket.on('presence_update', (data) => {
  {
    "user_id": "uuid",
    "status": "afk",
    "last_seen": "2026-04-18T10:00:00Z"
  }
});
```

#### FR-PRES-002: Multi-Tab Coordination
**Priority:** P1

**Requirements:**
- Use BroadcastChannel API for cross-tab communication
- Activity in any tab resets global AFK timer
- Presence state synchronized across tabs
- Handles browser compatibility gracefully

**Implementation:**
```javascript
// Cross-tab presence manager
const presenceChannel = new BroadcastChannel('presence_sync');

// On activity in any tab
presenceChannel.postMessage({ type: 'activity', timestamp: Date.now() });

// Other tabs receive and reset timer
presenceChannel.onmessage = (event) => {
  if (event.data.type === 'activity') {
    resetAFKTimer();
  }
};
```

#### FR-PRES-003: Session List
**Priority:** P2

**Requirements:**
- List all active sessions for user
- Show: browser, IP address, last activity
- Allow logout from specific sessions
- Current session marked clearly

**API Endpoints:**
```
GET /api/sessions
Authorization: Bearer {token}

Response 200:
{
  "sessions": [
    {
      "id": "uuid",
      "browser": "Chrome 120 on Windows",
      "ip": "192.168.1.100",
      "location": "New York, US",
      "last_activity": "2026-04-18T10:30:00Z",
      "is_current": true
    }
  ]
}

DELETE /api/sessions/:id
- Terminates specific session
- Does NOT affect current session if different
```

### 4.3 Contacts and Friends

#### FR-CONT-001: Friend Discovery
**Priority:** P0

**Requirements:**
- Search users by username (partial match)
- Exclude current friends and blocked users from results
- Max 10 results, case-insensitive

**API Endpoint:**
```
GET /api/users/search?q=john&limit=10
Authorization: Bearer {token}

Response 200:
{
  "users": [
    {
      "id": "uuid",
      "username": "john_doe",
      "display_name": "John Doe",
      "avatar_url": "/avatars/john.png",
      "is_friend": false,
      "is_pending": false
    }
  ]
}
```

#### FR-CONT-002: Friend Requests
**Priority:** P0

**Requirements:**
- Send request by user ID
- Prevent duplicate requests
- Notification to recipient
- Accept/Reject actions

**API Endpoints:**
```
POST /api/friends/requests
Authorization: Bearer {token}

Request:
{
  "user_id": "uuid",
  "message": "Hi, let's connect!" // optional
}

GET /api/friends/requests
Response:
{
  "incoming": [...],
  "outgoing": [...]
}

PATCH /api/friends/requests/:id
Request: { "action": "accept" | "reject" }
```

#### FR-CONT-003: Friend Management
**Priority:** P0

**Requirements:**
- List all confirmed friends with presence
- Remove friend (mutual removal)
- Check friendship before personal messaging

**API Endpoints:**
```
GET /api/friends
Response:
{
  "friends": [
    {
      "user": { ...user info },
      "presence": "online",
      "since": "2026-04-01T10:00:00Z"
    }
  ]
}

DELETE /api/friends/:user_id
- Removes friendship mutually
- No notification sent
```

#### FR-CONT-004: Blocking
**Priority:** P1

**Requirements:**
- Block any user by ID
- Block user from room (if admin)
- Blocked users cannot:
  - Send friend requests
  - Send personal messages
  - See online status
- Existing friendship terminated on block
- Chat history hidden from both parties

**API Endpoints:**
```
POST /api/blocks
Request: { "user_id": "uuid", "reason": "Spam" }

GET /api/blocks
Response: { "blocked_users": [...] }

DELETE /api/blocks/:user_id
// Unblock
```

#### FR-CONT-005: Personal Messaging
**Priority:** P0

**Requirements:**
- Only allowed between confirmed friends
- Check bidirectional block status
- Same message features as rooms

**Constraints:**
- Return 403 if not friends
- Return 403 if either user blocked
- Clear error messages in UI

### 4.4 Chat Rooms

#### FR-ROOM-001: Room Creation
**Priority:** P0

**Requirements:**
- Name: 3-50 chars, alphanumeric + hyphen/underscore
- Must be unique across system
- Description: optional, max 500 chars
- Visibility: public or private
- Creator becomes owner

**API Endpoint:**
```
POST /api/rooms
Authorization: Bearer {token}

Request:
{
  "name": "general-chat",
  "description": "General discussion room",
  "visibility": "public"
}

Response 201:
{
  "id": "uuid",
  "name": "general-chat",
  "description": "General discussion room",
  "visibility": "public",
  "owner_id": "uuid",
  "member_count": 1,
  "created_at": "2026-04-18T10:00:00Z"
}
```

#### FR-ROOM-002: Room Catalog
**Priority:** P0

**Requirements:**
- List all public rooms
- Search by name or description
- Pagination (20 per page)
- Show member count

**API Endpoint:**
```
GET /api/rooms?visibility=public&search=general&page=1

Response 200:
{
  "rooms": [
    {
      "id": "uuid",
      "name": "general-chat",
      "description": "...",
      "member_count": 150,
      "is_member": false
    }
  ],
  "total": 45,
  "page": 1,
  "per_page": 20
}
```

#### FR-ROOM-003: Room Join/Leave
**Priority:** P0

**Requirements:**
- Public rooms: free join
- Private rooms: invitation required
- Cannot leave if owner (must delete or transfer first)
- Ban prevents rejoin

**API Endpoints:**
```
POST /api/rooms/:id/join
Response: { "joined": true }

POST /api/rooms/:id/leave
Response: { "left": true }
// 400 if owner trying to leave
```

#### FR-ROOM-004: Room Membership
**Priority:** P0

**Requirements:**
- Roles: owner > admin > member
- Owners transfer ownership
- Owners manage admins
- Admins manage members
- Member list with online status

**API Endpoints:**
```
GET /api/rooms/:id/members
Response:
{
  "members": [
    {
      "user": { ... },
      "role": "admin",
      "joined_at": "...",
      "presence": "online"
    }
  ],
  "banned": [...]
}

PATCH /api/rooms/:id/members/:user_id
Request: { "role": "admin" | "member" }
// Only owner can assign admin

DELETE /api/rooms/:id/members/:user_id
// Remove member (admin action)
```

#### FR-ROOM-005: Room Moderation
**Priority:** P1

**Requirements:**
- Admin actions:
  - Delete any message
  - Remove members
  - Ban/unban users
  - View ban list
- Owner actions:
  - All admin actions
  - Remove admins
  - Delete room

**API Endpoints:**
```
POST /api/rooms/:id/bans
Request: { "user_id": "uuid", "reason": "Spam" }

DELETE /api/rooms/:id/bans/:user_id
// Unban

DELETE /api/rooms/:id
// Delete room (owner only)
// Also deletes all messages and files
```

#### FR-ROOM-006: Private Room Invitations
**Priority:** P1

**Requirements:**
- Owner/admins can invite users
- Invite by username
- Invited users notified
- Accept/decline option

**API Endpoints:**
```
POST /api/rooms/:id/invites
Request: { "username": "john_doe" }

GET /api/invites
// List pending invites for current user

POST /api/invites/:id/accept
POST /api/invites/:id/decline
```

### 4.5 Messaging

#### FR-MSG-001: Room Messaging
**Priority:** P0

**Requirements:**
- Send via Socket.IO for real-time delivery
- 3KB max text (UTF-8)
- Multiline support
- Emoji rendering

**Socket.IO Events:**
```javascript
// Client → Server
socket.emit('message:send', {
  room_id: 'uuid',
  content: 'Hello world!',
  reply_to: 'message-uuid' // optional
});

// Server → Client (broadcast to room)
socket.on('message:new', (data) => {
  {
    "id": "uuid",
    "room_id": "uuid",
    "sender": { ...user },
    "content": "Hello!",
    "reply_to": null,
    "created_at": "2026-04-18T10:00:00Z"
  }
});
```

#### FR-MSG-002: Personal Messaging
**Priority:** P0

**Requirements:**
- Same format as room messages
- Deliver only to friends
- Unread indicators

**Socket.IO Events:**
```javascript
socket.emit('message:personal', {
  recipient_id: 'user-uuid',
  content: 'Hi friend!'
});

socket.on('message:personal:new', (data) => { ... });
```

#### FR-MSG-003: Message Replies
**Priority:** P1

**Requirements:**
- Reference parent message
- Show parent preview
- Click navigates to original

**Data Structure:**
```json
{
  "id": "uuid",
  "content": "Reply text",
  "reply_to": {
    "id": "parent-uuid",
    "content_preview": "Original...",
    "sender": { ... }
  }
}
```

#### FR-MSG-004: Message Editing
**Priority:** P1

**Requirements:**
- Edit within 60 minutes of sending
- "Edited" flag with timestamp
- Edit history not preserved
- Notification not sent (silent update)

**Socket.IO Events:**
```javascript
socket.emit('message:edit', {
  message_id: 'uuid',
  content: 'Updated text'
});

socket.on('message:updated', (data) => { ... });
```

#### FR-MSG-005: Message Deletion
**Priority:** P1

**Requirements:**
- Author can delete own messages
- Admin can delete any room message
- Soft delete (mark deleted_at)
- Show "Message deleted" placeholder
- Real-time removal from all clients

**Socket.IO Events:**
```javascript
socket.emit('message:delete', { message_id: 'uuid' });
socket.on('message:deleted', { message_id: 'uuid' });
```

#### FR-MSG-006: Message History
**Priority:** P0

**Requirements:**
- Cursor-based pagination (infinite scroll)
- 50 messages per page
- Include attachments metadata
- Filter by date range (optional)

**API Endpoint:**
```
GET /api/rooms/:id/messages?cursor=uuid&limit=50

Response:
{
  "messages": [...],
  "next_cursor": "uuid",
  "has_more": true
}
```

#### FR-MSG-007: Personal Message History
**Priority:** P0

**Requirements:**
- List recent conversations
- Ordered by last message
- Unread count per conversation
- Same pagination as room messages

**API Endpoint:**
```
GET /api/conversations
Response:
{
  "conversations": [
    {
      "user": { ... },
      "last_message": { ... },
      "unread_count": 3,
      "updated_at": "..."
    }
  ]
}

GET /api/conversations/:user_id/messages?cursor=...
```

### 4.6 Attachments

#### FR-ATT-001: Image Upload
**Priority:** P1

**Requirements:**
- Max 3MB
- Supported: JPEG, PNG, GIF, WebP
- Thumbnail generation (200px)
- MIME type validation
- Magic bytes validation

**API Endpoint:**
```
POST /api/attachments
Content-Type: multipart/form-data

Request:
- file: (binary)
- room_id: "uuid" (optional, null for personal)
- recipient_id: "uuid" (optional, for personal)
- comment: "Optional caption"

Response:
{
  "id": "uuid",
  "filename": "image.png",
  "original_name": "screenshot.png",
  "mime_type": "image/png",
  "size": 2048000,
  "url": "/uploads/abc123.png",
  "thumbnail_url": "/uploads/abc123_thumb.png"
}
```

#### FR-ATT-002: File Upload
**Priority:** P1

**Requirements:**
- Max 20MB
- Any file type (with MIME validation)
- Original filename preserved
- Optional comment
- Access control by room membership

**Same endpoint as FR-ATT-001**

#### FR-ATT-003: Clipboard Paste
**Priority:** P2

**Requirements:**
- Detect paste event (Ctrl+V)
- Upload image data from clipboard
- Same restrictions as file upload

**Implementation:**
```javascript
document.addEventListener('paste', async (e) => {
  const items = e.clipboardData.items;
  for (let item of items) {
    if (item.type.startsWith('image/')) {
      const file = item.getAsFile();
      await uploadFile(file);
    }
  }
});
```

#### FR-ATT-004: Attachment Access
**Priority:** P1

**Requirements:**
- Files stored with random UUID filename
- Original extension preserved
- Access check on download
- Room members can download room files
- Friend can download personal files

**API Endpoint:**
```
GET /api/attachments/:id
// Returns redirect to file or streams file
// 403 if unauthorized access

GET /api/attachments/:id/download
// Forces download with original filename
```

### 4.7 Notifications

#### FR-NOTIF-001: Unread Indicators
**Priority:** P1

**Requirements:**
- Track last read message per room
- Count unread messages since
- Track last read per personal conversation
- Persistent across sessions

**Data Model:**
```javascript
{
  "user_id": "uuid",
  "room_id": "uuid", // or conversation_id
  "last_read_message_id": "uuid",
  "unread_count": 5,
  "updated_at": "..."
}
```

#### FR-NOTIF-002: Real-time Updates
**Priority:** P0

**Requirements:**
- Socket.IO for instant delivery
- Presence updates
- New message notifications
- Friend request notifications

**Socket.IO Events:**
```javascript
// Notifications channel
socket.on('notification:friend_request', (data) => { ... });
socket.on('notification:room_invite', (data) => { ... });
socket.on('presence:update', (data) => { ... });
```

---

## 5. Non-Functional Requirements

### 5.1 Performance Requirements

| ID | Requirement | Target |
|----|-------------|--------|
| NFR-PERF-001 | Simultaneous users | 300 |
| NFR-PERF-002 | Participants per room | 1000 |
| NFR-PERF-003 | Message delivery latency | < 3 seconds |
| NFR-PERF-004 | Presence update latency | < 2 seconds |
| NFR-PERF-005 | Page load time | < 2 seconds |
| NFR-PERF-006 | Message history query | < 200ms (50 messages) |
| NFR-PERF-007 | Attachment download | < 500ms (under 1MB) |
| NFR-PERF-008 | Search response | < 500ms |

### 5.2 Scalability Requirements

| ID | Requirement |
|----|-------------|
| NFR-SCALE-001 | Unlimited rooms per user (within storage limits) |
| NFR-SCALE-002 | 10,000+ messages per room |
| NFR-SCALE-003 | Support file storage up to available disk space |
| NFR-SCALE-004 | Cursor-based pagination for all lists |

### 5.3 Security Requirements

| ID | Requirement |
|----|-------------|
| NFR-SEC-001 | All passwords hashed with bcrypt (12 rounds) |
| NFR-SEC-002 | JWT tokens with 15min access, 7 day refresh |
| NFR-SEC-003 | HTTPS only in production |
| NFR-SEC-004 | CSRF protection for mutations |
| NFR-SEC-005 | Rate limiting: 100 req/min per IP |
| NFR-SEC-006 | File upload validation (MIME + magic bytes) |
| NFR-SEC-007 | XSS prevention via output encoding |
| NFR-SEC-008 | SQL injection prevention via parameterized queries |

### 5.4 Reliability Requirements

| ID | Requirement |
|----|-------------|
| NFR-REL-001 | 99.5% uptime (planned maintenance excluded) |
| NFR-REL-002 | Graceful degradation on connection loss |
| NFR-REL-003 | Automatic reconnection with backoff |
| NFR-REL-004 | Message queue for offline users |
| NFR-REL-005 | Session persistence across browser restart |

### 5.5 Usability Requirements

| ID | Requirement |
|----|-------------|
| NFR-UI-001 | Responsive design down to 1024x768 |
| NFR-UI-002 | Keyboard navigation support |
| NFR-UI-003 | ARIA labels for accessibility |
| NFR-UI-004 | Auto-scroll for new messages |
| NFR-UI-005 | Infinite scroll for history |
| NFR-UI-006 | Emoji picker for message composition |

---

## 6. Technical Requirements

### 6.1 Backend Architecture

```
src/
├── config/
│   ├── database.js       # DB connection & pooling
│   ├── socket.js         # Socket.IO configuration
│   └── auth.js           # JWT config
├── models/
│   ├── User.js           # User data access
│   ├── Room.js           # Room data access
│   ├── Message.js        # Message data access
│   └── ...
├── controllers/
│   ├── authController.js
│   ├── roomController.js
│   └── ...
├── middleware/
│   ├── auth.js            # JWT verification
│   ├── rateLimit.js       # Rate limiting
│   ├── validation.js      # Input validation
│   └── errorHandler.js
├── services/
│   ├── presenceService.js
│   ├── notificationService.js
│   └── uploadService.js
├── socket/
│   ├── handlers/
│   │   ├── messageHandler.js
│   │   ├── presenceHandler.js
│   │   └── roomHandler.js
│   └── auth.js           # Socket authentication
├── uploads/              # File storage directory
└── app.js
```

### 6.2 Database Schema

```sql
-- Users
CREATE TABLE users (
  id UUID PRIMARY KEY,
  username VARCHAR(50) UNIQUE NOT NULL,
  email VARCHAR(255) UNIQUE NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  display_name VARCHAR(100),
  avatar_url VARCHAR(500),
  presence_status VARCHAR(20) DEFAULT 'offline',
  last_activity TIMESTAMP WITH TIME ZONE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  deleted_at TIMESTAMP WITH TIME ZONE
);

-- Sessions
CREATE TABLE sessions (
  id UUID PRIMARY KEY,
  user_id UUID REFERENCES users(id) ON DELETE CASCADE,
  refresh_token_hash VARCHAR(255) NOT NULL,
  browser_info VARCHAR(255),
  ip_address INET,
  expires_at TIMESTAMP WITH TIME ZONE NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  last_activity TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Friendships
CREATE TABLE friendships (
  id UUID PRIMARY KEY,
  requester_id UUID REFERENCES users(id) ON DELETE CASCADE,
  addressee_id UUID REFERENCES users(id) ON DELETE CASCADE,
  status VARCHAR(20) DEFAULT 'pending', -- pending, accepted, rejected
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  UNIQUE(requester_id, addressee_id)
);

-- Blocks
CREATE TABLE blocks (
  id UUID PRIMARY KEY,
  blocker_id UUID REFERENCES users(id) ON DELETE CASCADE,
  blocked_id UUID REFERENCES users(id) ON DELETE CASCADE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  UNIQUE(blocker_id, blocked_id)
);

-- Rooms
CREATE TABLE rooms (
  id UUID PRIMARY KEY,
  name VARCHAR(50) UNIQUE NOT NULL,
  description TEXT,
  visibility VARCHAR(20) DEFAULT 'public', -- public, private
  owner_id UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  deleted_at TIMESTAMP WITH TIME ZONE
);

-- Room Memberships
CREATE TABLE room_memberships (
  id UUID PRIMARY KEY,
  room_id UUID REFERENCES rooms(id) ON DELETE CASCADE,
  user_id UUID REFERENCES users(id) ON DELETE CASCADE,
  role VARCHAR(20) DEFAULT 'member', -- owner, admin, member
  joined_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  UNIQUE(room_id, user_id)
);

-- Room Bans
CREATE TABLE room_bans (
  id UUID PRIMARY KEY,
  room_id UUID REFERENCES rooms(id) ON DELETE CASCADE,
  user_id UUID REFERENCES users(id) ON DELETE CASCADE,
  banned_by UUID REFERENCES users(id) ON DELETE SET NULL,
  reason TEXT,
  banned_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  expires_at TIMESTAMP WITH TIME ZONE,
  UNIQUE(room_id, user_id)
);

-- Messages
CREATE TABLE messages (
  id UUID PRIMARY KEY,
  room_id UUID REFERENCES rooms(id) ON DELETE CASCADE,
  sender_id UUID REFERENCES users(id) ON DELETE SET NULL,
  recipient_id UUID REFERENCES users(id) ON DELETE SET NULL, -- NULL for room messages
  content TEXT NOT NULL,
  type VARCHAR(20) DEFAULT 'text', -- text, image, file, system
  reply_to_id UUID REFERENCES messages(id) ON DELETE SET NULL,
  edited_at TIMESTAMP WITH TIME ZONE,
  deleted_at TIMESTAMP WITH TIME ZONE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Attachments
CREATE TABLE attachments (
  id UUID PRIMARY KEY,
  message_id UUID REFERENCES messages(id) ON DELETE CASCADE,
  filename VARCHAR(255) NOT NULL,
  original_name VARCHAR(255) NOT NULL,
  mime_type VARCHAR(100) NOT NULL,
  size INTEGER NOT NULL,
  path VARCHAR(500) NOT NULL,
  comment TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Read Receipts
CREATE TABLE read_receipts (
  id UUID PRIMARY KEY,
  user_id UUID REFERENCES users(id) ON DELETE CASCADE,
  room_id UUID REFERENCES rooms(id) ON DELETE CASCADE,
  last_message_id UUID REFERENCES messages(id),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  UNIQUE(user_id, room_id)
);

-- Personal read receipts
CREATE TABLE personal_read_receipts (
  id UUID PRIMARY KEY,
  user_id UUID REFERENCES users(id) ON DELETE CASCADE,
  partner_id UUID REFERENCES users(id) ON DELETE CASCADE,
  last_message_id UUID REFERENCES messages(id),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  UNIQUE(user_id, partner_id)
);

-- Indexes
CREATE INDEX idx_users_username ON users(username);
CREATE INDEX idx_users_email ON users(email);
CREATE INDEX idx_friendships_requester ON friendships(requester_id);
CREATE INDEX idx_friendships_addressee ON friendships(addressee_id);
CREATE INDEX idx_rooms_visibility ON rooms(visibility);
CREATE INDEX idx_room_memberships_room ON room_memberships(room_id);
CREATE INDEX idx_room_memberships_user ON room_memberships(user_id);
CREATE INDEX idx_messages_room ON messages(room_id);
CREATE INDEX idx_messages_sender ON messages(sender_id);
CREATE INDEX idx_messages_created ON messages(created_at);
CREATE INDEX idx_sessions_user ON sessions(user_id);
```

### 6.3 Socket.IO Event Contract

```javascript
// Connection
io.on('connection', async (socket) => {
  // Authentication via token from cookie or handshake
  const user = await verifySocketToken(socket);
  if (!user) return socket.disconnect();
  
  socket.user_id = user.id;
  socket.join(`user:${user.id}`);
});

// Presence events
const presenceEvents = {
  'presence:update': (socket, data) => {
    // data: { status: 'online' | 'afk' | 'offline' }
  },
  'presence:activity': (socket) => {
    // Reset AFK timer
  }
};

// Message events
const messageEvents = {
  'message:send': (socket, data) => {
    // data: { room_id, content, reply_to? }
  },
  'message:personal': (socket, data) => {
    // data: { recipient_id, content }
  },
  'message:edit': (socket, data) => {
    // data: { message_id, content }
  },
  'message:delete': (socket, data) => {
    // data: { message_id }
  },
  'message:typing': (socket, data) => {
    // data: { room_id } or { recipient_id }
  }
};

// Room events
const roomEvents = {
  'room:join': (socket, data) => {
    // data: { room_id }
  },
  'room:leave': (socket, data) => {
    // data: { room_id }
  },
  'room:mark_read': (socket, data) => {
    // data: { room_id, message_id }
  }
};

// Server → Client broadcasts
const broadcastEvents = {
  'presence:update': { user_id, status, last_seen },
  'message:new': { id, room_id, sender, content, reply_to, created_at },
  'message:personal:new': { id, sender, content, created_at },
  'message:updated': { id, content, edited_at },
  'message:deleted': { id },
  'typing:start': { user_id, room_id },
  'typing:stop': { user_id, room_id },
  'notification:friend_request': { request_id, from_user },
  'notification:room_invite': { invite_id, room }
};
```

### 6.4 Frontend Structure

```
public/
├── index.html
├── css/
│   ├── variables.css      # CSS custom properties
│   ├── base.css          # Reset & typography
│   ├── layout.css        # Chat layout (3-column)
│   ├── components.css    # Reusable components
│   └── themes.css        # Theme variables
├── js/
│   ├── app.js            # Main application
│   ├── api.js            # HTTP client
│   ├── socket.js         # Socket.IO client
│   ├── state.js          # Global state management
│   ├── utils.js          # Utilities
│   ├── components/       # Web Components
│   │   ├── chat-layout.js
│   │   ├── sidebar.js
│   │   ├── room-list.js
│   │   ├── contact-list.js
│   │   ├── chat-area.js
│   │   ├── message-list.js
│   │   ├── message-input.js
│   │   ├── member-list.js
│   │   ├── message-item.js
│   │   ├── emoji-picker.js
│   │   └── auth-modal.js
│   └── features/
│       ├── auth.js
│       ├── presence.js
│       ├── messages.js
│       └── rooms.js
└── uploads/              # Static file serving alias
```

---

## 7. UI/UX Specifications

### 7.1 Layout Structure

```
┌─────────────────────────────────────────────────────────────┐
│  HEADER: Logo | Search | User Menu (Presence, Settings, Logout) │
├──────────────────┬─────────────────────────┬──────────────────┤
│                  │                         │                  │
│   LEFT SIDEBAR   │      CHAT AREA         │  RIGHT SIDEBAR   │
│   (Collapsible)  │                         │  (Collapsible)   │
│                  │                         │                  │
│  ┌─────────────┐ │  ┌─────────────────┐   │  ┌──────────┐   │
│  │   ROOMS     │ │  │  MESSAGES       │   │  │ MEMBERS  │   │
│  │   - Room 1  │ │  │                 │   │  │ - User A │   │
│  │   - Room 2  │ │  │  [messages]     │   │  │ - User B │   │
│  │   - Room 3  │ │  │                 │   │  │ - User C │   │
│  │   [+ New]   │ │  └─────────────────┘   │  └──────────┘   │
│  ├─────────────┤ │         ↑              │                 │
│  │   FRIENDS   │ │  ┌─────────────────┐   │                 │
│  │   - John    │ │  │  INPUT AREA     │   │                 │
│  │   - Jane    │ │  │  [Text Input]   │   │                 │
│  │   [+ Add]   │ │  │  [Attachment 📎]│   │                 │
│  └─────────────┘ │  │  [Send Button →]│   │                 │
│                  │  └─────────────────┘   │                 │
└──────────────────┴─────────────────────────┴─────────────────┘
```

### 7.2 Component Specifications

#### Header Component
- Height: 48px
- Background: var(--header-bg)
- Left: Logo/App name
- Center: Global search (collapses on mobile)
- Right: User presence badge, settings dropdown, logout

#### Left Sidebar (300px, collapsible)
- **Rooms Section:**
  - Header with "Rooms" title and "+" button
  - List of joined rooms with unread badge
  - Active room highlighted
  - Hover shows room tooltip

- **Friends Section:**
  - Header with "Friends" title and "+" button
  - List of friends with presence indicator
  - Unread badge for personal messages
  - Online/AFK/Offline status dots

#### Chat Area (flex: 1)
- **Message List:**
  - Infinite scroll (load older on scroll up)
  - Auto-scroll to bottom on new message
  - Group consecutive messages from same user
  - Show avatar on first message in group
  - Edited indicator (pencil icon + time)
  - Reply preview above message

- **Message Input:**
  - Height: auto (min 40px, max 200px)
  - Emoji picker button
  - Attachment button
  - Send button (disabled if empty)
  - Typing indicator above input

#### Right Sidebar (250px, collapsible)
- **Member List:**
  - Header with room name and count
  - Filter/search input
  - Member list with roles (owner, admin badges)
  - Presence indicators
  - Context menu for admin actions

### 7.3 Color Scheme (Classic)

```css
:root {
  /* Backgrounds */
  --bg-primary: #f5f5f5;
  --bg-secondary: #ffffff;
  --bg-tertiary: #e8e8e8;
  --bg-hover: #e0e0e0;
  
  /* Text */
  --text-primary: #333333;
  --text-secondary: #666666;
  --text-muted: #999999;
  
  /* Accents */
  --accent-primary: #4a90d9;
  --accent-hover: #3a7bc8;
  --accent-light: #e8f1fa;
  
  /* Status */
  --status-online: #43b581;
  --status-afk: #faa61a;
  --status-offline: #747f8d;
  
  /* Messages */
  --message-bg-own: #cce5ff;
  --message-bg-other: #f0f0f0;
  --message-bg-system: #fff9e6;
  
  /* Borders */
  --border-color: #d1d1d1;
  --border-focus: #4a90d9;
}
```

### 7.4 Responsive Behavior

| Viewport | Left Sidebar | Right Sidebar |
|----------|--------------|---------------|
| >= 1200px | Visible | Visible |
| 768-1199px | Collapsible | Collapsed |
| < 768px | Drawer (overlay) | Drawer (overlay) |

### 7.5 Interactions

#### Presence Badge
- Green dot: Online
- Yellow dot: AFK
- Gray dot: Offline
- Pulses on recently changed

#### Message Actions (Context Menu)
- Reply
- Copy text
- Edit (if own message)
- Delete (if own or admin)
- React (emoji reactions)

#### Typing Indicator
```
User is typing...
[Animated dots]
```

---

## 8. Data Models

### 8.1 User Model

```typescript
interface User {
  id: string;              // UUID
  username: string;        // Unique, immutable
  email: string;           // Unique
  displayName: string;      // Optional
  avatarUrl: string | null;
  presence: PresenceStatus; // online | afk | offline
  lastActivity: Date;
  createdAt: Date;
}

interface PresenceStatus {
  status: 'online' | 'afk' | 'offline';
  lastSeen: Date;
}

interface Session {
  id: string;
  browserInfo: string;
  ipAddress: string;
  lastActivity: Date;
  isCurrent: boolean;
}
```

### 8.2 Room Model

```typescript
interface Room {
  id: string;
  name: string;            // Unique across system
  description: string;
  visibility: 'public' | 'private';
  ownerId: string;
  memberCount: number;
  isMember: boolean;
  role: 'owner' | 'admin' | 'member' | null;
  unreadCount: number;
  lastMessage?: Message;
  createdAt: Date;
}

interface RoomMember {
  user: User;
  role: 'owner' | 'admin' | 'member';
  joinedAt: Date;
  presence?: PresenceStatus;
}

interface RoomBan {
  user: User;
  bannedBy: User;
  reason?: string;
  bannedAt: Date;
  expiresAt?: Date;
}
```

### 8.3 Message Model

```typescript
interface Message {
  id: string;
  roomId?: string;         // Null for personal messages
  sender: User;
  recipientId?: string;    // Null for room messages
  content: string;         // Max 3KB
  type: 'text' | 'image' | 'file';
  replyTo?: MessageReply;
  attachments?: Attachment[];
  editedAt?: Date;
  deletedAt?: Date;
  createdAt: Date;
}

interface MessageReply {
  id: string;
  contentPreview: string;  // Truncated original
  sender: User;
}

interface Attachment {
  id: string;
  filename: string;        // UUID based
  originalName: string;     // User provided
  mimeType: string;
  size: number;
  url: string;
  thumbnailUrl?: string;    // For images
  comment?: string;
}
```

### 8.4 Friend/Contact Models

```typescript
interface Friend {
  user: User;
  since: Date;
  unreadCount: number;
}

interface FriendRequest {
  id: string;
  from: User;
  to: User;
  status: 'pending' | 'accepted' | 'rejected';
  message?: string;
  createdAt: Date;
}

interface Block {
  user: User;              // Blocked user
  blockedAt: Date;
}
```

---

## 9. API Specifications

### 9.1 Authentication Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | /api/auth/register | Create new account |
| POST | /api/auth/login | Authenticate user |
| POST | /api/auth/logout | End current session |
| POST | /api/auth/refresh | Refresh access token |
| POST | /api/auth/forgot-password | Request password reset |
| POST | /api/auth/reset-password | Complete password reset |
| PUT | /api/auth/password | Change password |

### 9.2 User Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | /api/users/me | Get current user |
| GET | /api/users/search | Search by username |
| GET | /api/users/:id | Get user by ID |
| DELETE | /api/account | Delete account |

### 9.3 Session Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | /api/sessions | List active sessions |
| DELETE | /api/sessions/:id | Terminate specific session |

### 9.4 Friend Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | /api/friends | List friends |
| POST | /api/friends/requests | Send friend request |
| GET | /api/friends/requests | List pending requests |
| PATCH | /api/friends/requests/:id | Accept/reject request |
| DELETE | /api/friends/:user_id | Remove friend |
| GET | /api/blocks | List blocked users |
| POST | /api/blocks | Block user |
| DELETE | /api/blocks/:user_id | Unblock user |

### 9.5 Room Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | /api/rooms | List rooms (public catalog) |
| POST | /api/rooms | Create new room |
| GET | /api/rooms/:id | Get room details |
| DELETE | /api/rooms/:id | Delete room |
| POST | /api/rooms/:id/join | Join room |
| POST | /api/rooms/:id/leave | Leave room |
| GET | /api/rooms/:id/members | List members |
| PATCH | /api/rooms/:id/members/:user_id | Update member role |
| DELETE | /api/rooms/:id/members/:user_id | Remove member |
| POST | /api/rooms/:id/bans | Ban user |
| DELETE | /api/rooms/:id/bans/:user_id | Unban user |
| POST | /api/rooms/:id/invites | Invite to private room |

### 9.6 Message Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | /api/rooms/:id/messages | Get room messages |
| GET | /api/conversations | List personal conversations |
| GET | /api/conversations/:user_id/messages | Get personal messages |

*Note: Sending messages via Socket.IO for real-time delivery*

### 9.7 Attachment Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | /api/attachments | Upload file/image |
| GET | /api/attachments/:id | Access file |
| GET | /api/attachments/:id/download | Download file |

---

## 10. Acceptance Criteria

### 10.1 Release Criteria

| Feature | Test Coverage | Integration Tests | Performance |
|---------|--------------|-------------------|-------------|
| Authentication | >= 90% | Yes | Pass |
| Presence | >= 85% | Yes | Pass |
| Friends | >= 85% | Yes | Pass |
| Rooms | >= 85% | Yes | Pass |
| Messages | >= 90% | Yes | Pass |
| Attachments | >= 80% | Yes | Pass |
| Notifications | >= 80% | Yes | Pass |

### 10.2 Definition of Done

- [ ] All acceptance criteria met
- [ ] Code reviewed and merged
- [ ] Unit tests passing (>= 80% coverage)
- [ ] Integration tests passing
- [ ] Security review passed
- [ ] Performance benchmarks met
- [ ] Documentation complete
- [ ] UI/UX review approved

### 10.3 Feature Acceptance

Each feature must meet these criteria:

**FR-AUTH-001 (Registration):**
- [ ] User can register with email, password, username
- [ ] Duplicate email rejected with clear error
- [ ] Duplicate username rejected with clear error
- [ ] Password validation enforced
- [ ] Account created in database
- [ ] Responds within 500ms

*(Similar detailed criteria for each FR-xxx requirement)*

---

## 11. Milestones

### Milestone 1: Foundation (Week 1-2)
**Goal:** Core infrastructure and authentication

**Tasks:**
- [T-001] Project setup (Node.js, Express, Socket.IO)
- [T-002] Database schema implementation
- [T-003] User registration and login
- [T-004] JWT authentication system
- [T-005] Frontend project skeleton
- [T-006] HTML/CSS layout structure

**Deliverables:**
- Working backend with auth
- Basic frontend layout
- User can register and log in

**Target Date:** End of Week 2

---

### Milestone 2: Presence & Contacts (Week 3-4)
**Goal:** User relationships and presence system

**Tasks:**
- [T-007] Presence tracking (Socket.IO)
- [T-008] Multi-tab coordination
- [T-009] Session management
- [T-010] Friend request system
- [T-011] Friend management
- [T-012] User blocking

**Deliverables:**
- Online/AFK/Offline indicators
- Friend list with presence
- Friend requests working
- Active sessions visible

**Target Date:** End of Week 4

---

### Milestone 3: Rooms (Week 5-6)
**Goal:** Room functionality

**Tasks:**
- [T-013] Room creation API
- [T-014] Room catalog (public rooms)
- [T-015] Join/leave rooms
- [T-016] Room memberships
- [T-017] Room roles (owner/admin/member)
- [T-018] Room moderation (ban/kick/delete)
- [T-019] Room deletion

**Deliverables:**
- Users can create rooms
- Public room catalog working
- Role-based permissions
- Admin actions functional

**Target Date:** End of Week 6

---

### Milestone 4: Messaging (Week 7-8)
**Goal:** Core messaging features

**Tasks:**
- [T-020] Text messaging (Socket.IO)
- [T-021] Room messages
- [T-022] Personal messaging
- [T-023] Message history with pagination
- [T-024] Message replies
- [T-025] Message editing
- [T-026] Message deletion
- [T-027] Typing indicators

**Deliverables:**
- Real-time messaging functional
- Message history with infinite scroll
- Reply and edit features working
- Personal messaging between friends

**Target Date:** End of Week 8

---

### Milestone 5: Attachments (Week 9)
**Goal:** File and image sharing

**Tasks:**
- [T-028] File upload endpoint
- [T-029] Image upload with thumbnails
- [T-030] Clipboard paste support
- [T-031] File download/access
- [T-032] File storage management

**Deliverables:**
- Images upload and display
- Files upload and download
- Clipboard paste works
- Access control functional

**Target Date:** End of Week 9

---

### Milestone 6: Notifications (Week 10)
**Goal:** Notification system

**Tasks:**
- [T-033] Unread message tracking
- [T-034] Unread indicators UI
- [T-035] Friend request notifications
- [T-036] Room invite notifications
- [T-037] Real-time notification delivery

**Deliverables:**
- Unread badges on rooms/contacts
- Notification handling
- Real-time updates working

**Target Date:** End of Week 10

---

### Milestone 7: Polish & Release (Week 11-12)
**Goal:** Production readiness

**Tasks:**
- [T-038] UI/UX refinement
- [T-039] Performance optimization
- [T-040] Security audit
- [T-041] Documentation completion
- [T-042] Deployment preparation
- [T-043] Load testing
- [T-044] Bug fixes

**Deliverables:**
- Production-ready application
- Complete documentation
- Deployed and tested

**Target Date:** End of Week 12

---

### Optional: Advanced Features (Future)

- [ ] XMPP protocol support
- [ ] Federation between servers
- [ ] Admin dashboard
- [ ] Federation statistics

---

## 12. Risks and Mitigations

### 12.1 Technical Risks

| Risk | Impact | Likelihood | Mitigation |
|------|--------|------------|------------|
| WebSocket performance degrades at scale | High | Medium | Implement Redis adapter, room-based broadcasting |
| Database queries slow with 10K+ messages | High | Medium | Proper indexing, query optimization, consider PostgreSQL |
| File storage grows unbounded | Medium | High | Implement quotas, automated cleanup policies |
| XSS via message content | High | Medium | Sanitize all output, use DOMPurify |
| Session management vulnerabilities | High | Low | Secure tokens, rotation, HTTP-only cookies |
| File upload security issues | Medium | Medium | MIME validation, magic bytes, size limits |

### 12.2 Project Risks

| Risk | Impact | Likelihood | Mitigation |
|------|--------|------------|------------|
| Scope creep | Medium | High | Strict adherence to PRD, change control process |
| Integration complexity | Medium | Medium | Early Socket.IO testing, modular architecture |
| Browser compatibility issues | Medium | Medium | Feature detection, polyfills, graceful degradation |

---

## 13. Appendices

### Appendix A: Project Decisions Reference

From .omc/axiom/project_decisions.md:

- Backend: Node.js with Express.js
- Database: SQLite (dev), PostgreSQL (prod)
- Real-time: Socket.IO
- Frontend: Vanilla JavaScript with Web Components
- File Storage: Local filesystem
- Authentication: JWT tokens with refresh token rotation

### Appendix B: Atomic Task List

```
[ ] T-001: Project setup - Initialize Node.js project with Express and dependencies
[ ] T-002: Database schema - Create all tables and indexes
[ ] T-003: Registration API - Implement user registration endpoint
[ ] T-004: Login/Logout API - Implement authentication flow
[ ] T-005: JWT middleware - Create authentication middleware
[ ] T-006: Frontend structure - Set up HTML, CSS, JS structure
[ ] T-007: Presence service - Track and update user presence
[ ] T-008: Multi-tab coordination - BroadcastChannel implementation
[ ] T-009: Session management - Active session tracking and termination
[ ] T-010: Friend requests - Send friend request functionality
[ ] T-011: Friend management - Accept/reject/remove friends
[ ] T-012: User blocking - Block/unblock users
[ ] T-013: Room creation - Create room API and UI
[ ] T-014: Room catalog - List public rooms with search
[ ] T-015: Room membership - Join/leave rooms
[ ] T-016: Room roles - Owner, admin, member roles
[ ] T-017: Room moderation - Ban/kick/delete for admins
[ ] T-018: Room deletion - Owner can delete room
[ ] T-019: Text messaging - Send/receive messages via Socket.IO
[ ] T-020: Message history - Pagination and infinite scroll
[ ] T-021: Message replies - Thread/reply functionality
[ ] T-022: Message editing - Edit within time window
[ ] T-023: Message deletion - Soft delete functionality
[ ] T-024: Personal messaging - Friend-to-friend messages
[ ] T-025: Image upload - Handle image uploads with thumbnails
[ ] T-026: File upload - Generic file upload handling
[ ] T-027: Clipboard paste - Image paste from clipboard
[ ] T-028: Attachment access - File serving with access control
[ ] T-029: Unread tracking - Track and display unread counts
[ ] T-030: Notifications - Real-time notification system
[ ] T-031: UI/UX polish - Final UI refinements
[ ] T-032: Testing - Comprehensive test coverage
[ ] T-033: Documentation - Complete technical documentation
[ ] T-034: Deployment - Production deployment setup
```

---

## Document History

| Version | Date | Author | Changes |
|---------|------|--------|---------|
| 0.1.0 | 2026-04-18 | Axiom PRD | Initial draft |
| 1.0.0 | 2026-04-18 | Axiom PRD | Complete PRD with all sections |

---

**PRD Status:** COMPLETE  
**Next Step:** Await stakeholder confirmation before proceeding to axiom-system-architect

---

*End of Product Requirements Document*
