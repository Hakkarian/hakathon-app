export interface User {
  id: string;
  username: string;
  email: string;
  displayName: string | null;
  avatarUrl: string | null;
  status: 'ONLINE' | 'AFK' | 'OFFLINE';
  lastSeen: string;
}

export interface Session {
  id: string;
  browserInfo: string | null;
  ipAddress: string | null;
  createdAt: string;
  lastActivity: string;
  isCurrent: boolean;
}

export interface Room {
  id: string;
  name: string;
  description: string | null;
  isPrivate: boolean;
  ownerId: string;
  role?: 'OWNER' | 'ADMIN' | 'MEMBER';
  isMember: boolean;
  isBanned: boolean;
  memberCount?: number;
  unreadCount?: number;
  lastMessageAt?: string;
  createdAt: string;
}

export interface RoomMember {
  id: string;
  userId: string;
  username: string;
  displayName: string | null;
  avatarUrl: string | null;
  role: 'OWNER' | 'ADMIN' | 'MEMBER';
  status: 'ONLINE' | 'AFK' | 'OFFLINE';
  joinedAt: string;
}

export interface RoomBan {
  id: string;
  userId: string;
  username: string;
  displayName: string | null;
  bannedBy: {
    id: string;
    username: string;
  };
  reason: string | null;
  bannedAt: string;
}

export interface Message {
  id: string;
  roomId: string;
  senderId: string;
  sender: {
    id: string;
    username: string;
    displayName: string | null;
    avatarUrl: string | null;
  };
  content: string;
  type: 'TEXT' | 'IMAGE' | 'FILE' | 'SYSTEM';
  isDeleted: boolean;
  replyToId: string | null;
  replyTo?: {
    id: string;
    content: string;
    sender: {
      id: string;
      username: string;
      displayName: string | null;
    };
  };
  createdAt: string;
  updatedAt: string;
  editedAt?: string | null;
  files?: UploadFile[];
  reactions?: MessageReaction[];
}

export interface MessageReaction {
  id: string;
  emoji: string;
  userId: string;
  username: string;
  displayName: string | null;
  avatarUrl: string | null;
  createdAt: string;
}

export interface Friend {
  id: string;
  userId: string;
  friendId: string;
  username: string;
  displayName: string | null;
  avatarUrl: string | null;
  status: 'ONLINE' | 'AFK' | 'OFFLINE';
  createdAt: string;
}

export interface FriendRequest {
  id: string;
  userId: string;
  username: string;
  displayName: string | null;
  avatarUrl: string | null;
  requestText: string | null;
  createdAt: string;
  direction: 'incoming' | 'outgoing';
}

export interface BlockedUser {
  id: string;
  blockedId: string;
  username: string;
  displayName: string | null;
  avatarUrl: string | null;
  createdAt: string;
}

export interface UploadFile {
  id: string;
  filename: string;
  originalName: string;
  mimeType: string;
  size: number;
  url: string;
  comment?: string;
  createdAt: string;
}

export interface DMRoom {
  id: string;
  name: string;
  description: string | null;
  otherUser: {
    id: string;
    username: string;
    displayName: string | null;
    avatarUrl: string | null;
    status: 'ONLINE' | 'AFK' | 'OFFLINE';
  };
  lastMessage?: {
    content: string;
    createdAt: string;
  };
  unreadCount: number;
}
