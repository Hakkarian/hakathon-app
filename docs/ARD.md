# Architecture Requirements Document (ARD)
# Classic Web Chat Server

**Version:** 1.0.0  
**Date:** 2026-04-18  
**Status:** Draft  
**Author:** Axiom PRD Engineer

---

## Table of Contents

1. [Introduction](#1-introduction)
2. [Personas](#2-personas)
3. [User Stories](#3-user-stories)
4. [Feature Catalogue](#4-feature-catalogue)
5. [Domain Model](#5-domain-model)
6. [Architecture Constraints](#6-architecture-constraints)
7. [Assumptions and Dependencies](#7-assumptions-and-dependencies)

---

## 1. Introduction

### 1.1 Purpose

This document defines the architectural requirements for a Classic Web Chat Server application. It establishes the foundational understanding of user needs, system capabilities, and technical constraints before detailed design and implementation.

### 1.2 Scope

The Classic Web Chat Server is a real-time communication platform supporting:
- User registration and authentication
- Friend/contacts management
- Public and private chat rooms
- Personal messaging between friends
- File and image sharing
- Presence awareness (online/AFK/offline)
- Real-time notifications

### 1.3 Target Audience

- System Architects
- Product Managers
- Developers
- QA Engineers
- DevOps Engineers

---

## 2. Personas

### 2.1 Primary Personas

#### Persona 1: Regular User (Alex)

**Demographics:**
- Age: 25-45
- Technical proficiency: Basic to intermediate
- Usage pattern: Daily communications with friends and interest groups

**Goals:**
- Stay connected with friends in real-time
- Join communities of interest
- Share files and media seamlessly
- Manage contact lists easily

**Pain Points:**
- Complex registration processes
- Missing messages when offline
- Poor file sharing experience
- Confusing UI layouts

**Needs:**
- Simple, intuitive interface
- Reliable message delivery
- Clear presence indicators
- Easy friend discovery

#### Persona 2: Community Administrator (Jordan)

**Demographics:**
- Age: 30-50
- Technical proficiency: Intermediate
- Usage pattern: Manages multiple communities/rooms

**Goals:**
- Create and manage communities
- Maintain order in chat rooms
- Delegate administrative tasks
- Monitor community health

**Pain Points:**
- Limited moderation tools
- Difficult member management
- Lack of audit trails
- Spam and abuse handling

**Needs:**
- Comprehensive admin tools
- Member management capabilities
- Content moderation features
- Role-based permissions

#### Persona 3: Server Administrator (Sam)

**Demographics:**
- Age: 25-55
- Technical proficiency: Advanced
- Usage pattern: System maintenance and monitoring

**Goals:**
- Maintain server uptime
- Monitor performance metrics
- Manage system resources
- Ensure data security

**Pain Points:**
- Complex deployment processes
- Limited monitoring visibility
- Difficult backup procedures
- Federation management complexity

**Needs:**
- Clear system metrics
- Easy backup/restore
- Federation monitoring (optional)
- Resource usage tracking

---

## 3. User Stories

### 3.1 Authentication and User Management

```
US-AUTH-001
As a new user, I want to register with email, password, and username
So that I can create a personal account

Acceptance Criteria:
- Email must be unique and validated
- Username must be unique and immutable after creation
- Password must meet security requirements (min 8 chars, complexity)
- Confirmation email sent upon registration (optional)
```

```
US-AUTH-002
As a registered user, I want to sign in with email and password
So that I can access my account

Acceptance Criteria:
- Successful login returns JWT access token and refresh token
- Failed login attempts are rate-limited
- Session persists across browser sessions (remember me)
```

```
US-AUTH-003
As a user, I want to reset my forgotten password
So that I can regain access to my account

Acceptance Criteria:
- Password reset link sent to registered email
- Link expires after 24 hours
- New password must meet security requirements
```

```
US-AUTH-004
As a logged-in user, I want to change my password
So that I can maintain account security

Acceptance Criteria:
- Requires current password verification
- New password must differ from current
- All sessions remain valid after change
```

```
US-AUTH-005
As a user, I want to delete my account
So that I can permanently remove my data

Acceptance Criteria:
- Requires password confirmation
- Deletes user account, owned rooms, and all associated content
- Cascading deletion of messages and files
- Irreversible action with clear warning
```

### 3.2 Presence and Sessions

```
US-PRES-001
As a user, I want my online status to be visible to friends
So that they know when I'm available to chat

Acceptance Criteria:
- Status shows: online, AFK, offline
- AFK triggered after 1 minute of inactivity across all tabs
- Status updates in real-time for contacts
```

```
US-PRES-002
As a user, I want my presence to be coordinated across multiple tabs
So that I'm not shown as online in one tab and AFK in another

Acceptance Criteria:
- Activity in any tab resets AFK timer globally
- Presence state is synchronized across all open tabs
- Cross-tab communication via BroadcastChannel or equivalent
```

```
US-PRES-003
As a user, I want to view my active sessions
So that I can understand where I'm logged in

Acceptance Criteria:
- Shows browser type and approximate IP location
- Allows termination of specific sessions
- Logout affects only current browser session
```

### 3.3 Contacts and Friends

```
US-CONT-001
As a user, I want to send friend requests by username
So that I can connect with other users

Acceptance Criteria:
- Username search with auto-complete
- Request sent to target user
- Notification delivered to target user
```

```
US-CONT-002
As a user, I want to accept or reject friend requests
So that I can control my contact list

Acceptance Criteria:
- Clear UI for pending requests
- Accept adds to mutual friends list
- Reject removes request permanently
```

```
US-CONT-003
As a user, I want to remove friends from my list
So that I can manage my connections

Acceptance Criteria:
- Removal is mutual (both parties lose friendship)
- Chat history remains accessible
- No notification sent to removed friend
```

```
US-CONT-004
As a user, I want to block other users
So that I can prevent unwanted contact

Acceptance Criteria:
- Blocks all personal messaging
- Freezes existing chat history visibility
- Terminates friendship if exists
- Blocked user cannot send friend requests
```

```
US-CONT-005
As a user, I want to send personal messages only to friends
So that I maintain privacy control

Acceptance Criteria:
- Messaging disabled for non-friends
- Neither user banned (bidirectional check)
- Clear indication why messaging is unavailable
```

### 3.4 Chat Rooms

```
US-ROOM-001
As a user, I want to create public rooms
So that I can build communities

Acceptance Criteria:
- Unique room name enforced
- Optional description field
- Creator becomes owner
- Public rooms appear in catalog
```

```
US-ROOM-002
As a user, I want to create private rooms
So that I can have controlled group conversations

Acceptance Criteria:
- Invitation-only access
- Not listed in public catalog
- Owner controls membership
```

```
US-ROOM-003
As a user, I want to join public rooms from a catalog
So that I can discover communities

Acceptance Criteria:
- Browse all public rooms
- Search by name or description
- One-click join for public rooms
```

```
US-ROOM-004
As a room owner, I want to delete my room
So that I can remove inactive communities

Acceptance Criteria:
- Confirmation required
- Deletes all messages and files
- Removes all members
- Irreversible action
```

```
US-ROOM-005
As a room owner, I want to appoint admins
So that I can delegate management

Acceptance Criteria:
- Multiple admins allowed
- Admins have elevated permissions
- Owner can remove admins
- Clear admin indicator in UI
```

```
US-ROOM-006
As a room admin, I want to moderate content
So that I can maintain community standards

Acceptance Criteria:
- Delete any message in room
- Remove members from room
- Ban users from room
- View list of banned users
- Remove bans
```

```
US-ROOM-007
As a room member, I want to leave rooms
So that I can exit unwanted conversations

Acceptance Criteria:
- Free to leave any room
- Owner cannot leave own room (must delete or transfer)
- All message history preserved
```

### 3.5 Messaging

```
US-MSG-001
As a user, I want to send text messages
So that I can communicate with others

Acceptance Criteria:
- Maximum 3KB UTF-8 text
- Multiline support
- Emojis rendered correctly
- Real-time delivery
```

```
US-MSG-002
As a user, I want to reply to specific messages
So that I can maintain conversation context

Acceptance Criteria:
- Reply indicator shows original message
- Click reply navigates to original
- Nested replies supported
```

```
US-MSG-003
As a user, I want to edit my sent messages
So that I can correct mistakes

Acceptance Criteria:
- Edit within reasonable time frame (e.g., 1 hour)
- "Edited" indicator shown
- Edit history not preserved (single edit)
```

```
US-MSG-004
As a message author or admin, I want to delete messages
So that I can remove inappropriate or mistaken content

Acceptance Criteria:
- Author can delete own messages
- Room admin can delete any room message
- Deletion propagates to all clients
- Placeholder or complete removal option
```

```
US-MSG-005
As a user, I want to view message history
So that I can catch up on conversations

Acceptance Criteria:
- Infinite scroll for historical messages
- Messages persist indefinitely
- Fast loading with pagination
```

```
US-MSG-006
As a user, I want offline messages to be preserved
So that I don't miss conversations when offline

Acceptance Criteria:
- Messages stored server-side
- Delivered upon reconnection
- Unread indicators for missed messages
```

### 3.6 Attachments

```
US-ATT-001
As a user, I want to upload images
So that I can share visual content

Acceptance Criteria:
- Maximum 3MB image size
- Common formats supported (JPEG, PNG, GIF, WebP)
- Thumbnail generation
- Click to view full size
```

```
US-ATT-002
As a user, I want to upload files
So that I can share documents

Acceptance Criteria:
- Maximum 20MB file size
- Original filename preserved
- Optional comment/description
- Download capability for authorized users
```

```
US-ATT-003
As a user, I want to paste images from clipboard
So that I can quickly share screenshots

Acceptance Criteria:
- Ctrl+V paste support
- Automatic upload of pasted image
- Progress indication during upload
```

```
US-ATT-004
As a user restricted from a room, I want uploaded files to remain accessible
So that conversation context is preserved

Acceptance Criteria:
- Files persist after user loses access
- Access control based on room membership, not uploader status
```

### 3.7 Notifications

```
US-NOTIF-001
As a user, I want unread message indicators
So that I can track conversations needing attention

Acceptance Criteria:
- Badge counts for rooms and contacts
- Persistent across sessions
- Clear all/mark read functionality
```

```
US-NOTIF-002
As a user, I want real-time presence updates
So that I know when friends come online

Acceptance Criteria:
- Low-latency updates (< 2 seconds)
- Visual indicators in contacts list
- Status change notifications
```

---

## 4. Feature Catalogue

### 4.1 Feature List

| ID | Feature | Category | Priority | Depends On |
|----|---------|----------|----------|------------|
| F-001 | User Registration | Authentication | P0 | - |
| F-002 | User Login/Logout | Authentication | P0 | F-001 |
| F-003 | Password Reset | Authentication | P1 | F-001 |
| F-004 | Password Change | Authentication | P1 | F-002 |
| F-005 | Account Deletion | Authentication | P1 | F-002 |
| F-006 | Session Management | Authentication | P1 | F-002 |
| F-007 | Presence Tracking | Presence | P0 | F-002 |
| F-008 | Multi-Tab Presence | Presence | P1 | F-007 |
| F-009 | AFK Detection | Presence | P1 | F-007 |
| F-010 | Active Sessions List | Presence | P2 | F-006 |
| F-011 | Friend Requests | Contacts | P0 | F-002 |
| F-012 | Friend Management | Contacts | P0 | F-011 |
| F-013 | User Blocking | Contacts | P1 | F-002 |
| F-014 | Personal Messaging | Messaging | P0 | F-012 |
| F-015 | Room Creation | Rooms | P0 | F-002 |
| F-016 | Room Catalog | Rooms | P0 | F-015 |
| F-017 | Room Join/Leave | Rooms | P0 | F-015 |
| F-018 | Room Administration | Rooms | P1 | F-015 |
| F-019 | Member Moderation | Rooms | P1 | F-018 |
| F-020 | Room Deletion | Rooms | P1 | F-015 |
| F-021 | Text Messaging | Messaging | P0 | F-002 |
| F-022 | Message Replies | Messaging | P1 | F-021 |
| F-023 | Message Editing | Messaging | P1 | F-021 |
| F-024 | Message Deletion | Messaging | P1 | F-021 |
| F-025 | Message History | Messaging | P0 | F-021 |
| F-026 | Image Upload | Attachments | P1 | F-021 |
| F-027 | File Upload | Attachments | P1 | F-021 |
| F-028 | Clipboard Paste | Attachments | P2 | F-026 |
| F-029 | Unread Indicators | Notifications | P1 | F-021 |
| F-030 | Real-time Notifications | Notifications | P0 | F-002 |
| F-031 | Jabber/XMPP Support | Advanced | P3 | - |
| F-032 | Federation | Advanced | P3 | F-031 |
| F-033 | Admin Dashboard | Advanced | P3 | F-032 |

---

## 5. Domain Model

### 5.1 Core Entities

```
User
├── id: UUID (PK)
├── username: String (unique, immutable)
├── email: String (unique)
├── password_hash: String
├── display_name: String
├── avatar_url: String (optional)
├── presence_status: Enum [online, afk, offline]
├── last_activity: DateTime
├── created_at: DateTime
├── updated_at: DateTime
└── deleted_at: DateTime (soft delete)

Session
├── id: UUID (PK)
├── user_id: UUID (FK)
├── token: String (JWT)
├── refresh_token: String
├── browser_info: String
├── ip_address: String
├── expires_at: DateTime
├── created_at: DateTime
└── last_activity: DateTime

Friendship
├── id: UUID (PK)
├── requester_id: UUID (FK)
├── addressee_id: UUID (FK)
├── status: Enum [pending, accepted, blocked]
├── created_at: DateTime
├── updated_at: DateTime
└── unique(requester_id, addressee_id)

Block
├── id: UUID (PK)
├── blocker_id: UUID (FK)
├── blocked_id: UUID (FK)
├── created_at: DateTime
└── unique(blocker_id, blocked_id)

Room
├── id: UUID (PK)
├── name: String (unique)
├── description: Text
├── visibility: Enum [public, private]
├── owner_id: UUID (FK)
├── created_at: DateTime
├── updated_at: DateTime
└── deleted_at: DateTime (soft delete)

RoomMembership
├── id: UUID (PK)
├── room_id: UUID (FK)
├── user_id: UUID (FK)
├── role: Enum [owner, admin, member]
├── joined_at: DateTime
└── unique(room_id, user_id)

RoomBan
├── id: UUID (PK)
├── room_id: UUID (FK)
├── user_id: UUID (FK)
├── banned_by: UUID (FK)
├── reason: Text (optional)
├── banned_at: DateTime
├── expires_at: DateTime (optional)
└── unique(room_id, user_id)

Message
├── id: UUID (PK)
├── room_id: UUID (FK, nullable)
├── sender_id: UUID (FK)
├── recipient_id: UUID (FK, nullable for room messages)
├── content: Text (max 3KB)
├── type: Enum [text, file, image]
├── reply_to_id: UUID (FK, nullable)
├── edited_at: DateTime (nullable)
├── deleted_at: DateTime (nullable)
├── created_at: DateTime
└── updated_at: DateTime

Attachment
├── id: UUID (PK)
├── message_id: UUID (FK)
├── filename: String
├── original_name: String
├── mime_type: String
├── size: Integer
├── path: String
├── comment: Text (optional)
├── created_at: DateTime
└── deleted_at: DateTime (nullable)

Presence
├── id: UUID (PK)
├── user_id: UUID (FK)
├── status: Enum [online, afk, offline]
├── last_seen: DateTime
└── socket_id: String (nullable)
```

### 5.2 Entity Relationships

```
One-to-Many:
- User → Sessions
- User → Rooms (as owner)
- User → Messages (as sender)
- Room → Messages
- Room → RoomMemberships
- Room → RoomBans
- Message → Attachments

Many-to-Many:
- User ↔ User (Friendship)
- User ↔ User (Block)
- User ↔ Room (RoomMembership)

Self-Referential:
- Message → Message (Reply)
```

---

## 6. Architecture Constraints

### 6.1 Technical Constraints

From project_decisions.md:

| Constraint | Requirement |
|------------|-------------|
| Backend Framework | Node.js with Express.js |
| Database | SQLite (dev), PostgreSQL (prod) |
| Real-time | Socket.IO |
| Frontend | Vanilla JavaScript with Web Components |
| Authentication | JWT with refresh token rotation |
| ORM Approach | Raw SQL with query builders |
| Caching | In-memory for presence/session |
| Session Store | SQLite |

### 6.2 Performance Constraints

| Constraint | Value |
|------------|-------|
| Max Concurrent Users | 300 |
| Max Participants per Room | 1000 |
| Max Rooms per User | Unlimited |
| Message Delivery Latency | < 3 seconds |
| Presence Update Latency | < 2 seconds |
| Max Messages per Room | 10,000+ |
| Max File Size | 20MB |
| Max Image Size | 3MB |
| Max Message Size | 3KB |

### 6.3 Security Constraints

| Constraint | Implementation |
|------------|----------------|
| Password Hashing | bcrypt (12 rounds) |
| JWT Access Token TTL | 15 minutes |
| Refresh Token TTL | 7 days |
| CSRF Protection | Required for state-changing ops |
| Rate Limiting | 100 req/min per IP |
| File Validation | MIME type + magic bytes |

---

## 7. Assumptions and Dependencies

### 7.1 Assumptions

1. Users will primarily access the chat via modern browsers (Chrome, Firefox, Safari, Edge)
2. Network connectivity will be generally stable but may have intermittent disruptions
3. File storage will be on local filesystem with adequate capacity
4. Single-server deployment initially (no clustering required)
5. Users are responsible for their own content moderation within legal frameworks

### 7.2 Dependencies

#### External Dependencies

| Dependency | Purpose | Version |
|------------|---------|---------|
| Node.js | Runtime | 18.x+ |
| Socket.IO | WebSocket library | 4.x |
| bcrypt | Password hashing | Latest |
| jsonwebtoken | JWT handling | Latest |
| multer | File upload handling | Latest |
| sqlite3 | Database driver | Latest |

#### Internal Dependencies

| Feature | Depends On |
|---------|-----------|
| Real-time messaging | Authentication system |
| File uploads | Room/Personal messaging |
| Presence | Session management |
| Friend requests | User accounts |
| Room moderation | Room membership |

### 7.3 Risks

| Risk | Impact | Mitigation |
|------|--------|------------|
| WebSocket scaling limitations | High | Implement room-based broadcasting, plan for horizontal scaling |
| File storage exhaustion | Medium | Implement quotas, cleanup policies, monitoring |
| Database performance at scale | Medium | Indexing, query optimization, consider PostgreSQL early |
| XSS via user content | High | Content sanitization, CSP headers |
| Session hijacking | Medium | Secure cookies, token rotation, IP binding (optional) |

---

## 8. Glossary

| Term | Definition |
|------|------------|
| AFK | Away From Keyboard - presence state indicating inactivity |
| JWT | JSON Web Token - compact, self-contained authentication token |
| ORM | Object-Relational Mapping - technique for database access |
| Presence | Real-time indication of user online status |
| Room | Named chat channel with members and message history |
| Socket.IO | JavaScript library for real-time web applications |
| XMPP | Extensible Messaging and Presence Protocol |

---

## Document History

| Version | Date | Author | Changes |
|---------|------|--------|---------|
| 1.0.0 | 2026-04-18 | Axiom PRD | Initial creation |

---

*End of Architecture Requirements Document*
