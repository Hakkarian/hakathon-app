import { useEffect, useRef, useCallback, useState } from 'react';
import { io, Socket } from 'socket.io-client';
import { useQueryClient } from '@tanstack/react-query';
import { supabase } from '../lib/supabase';
import { useChatStore } from '../store/chatStore';
import type { Message, Room as RoomType, Friend, MessageReaction } from '../types';
import toast from 'react-hot-toast';

const API_URL = import.meta.env.VITE_API_URL || '';

interface SocketEvents {
  // Room events
  'room:joined': (data: { roomId: string; room?: Room }) => void;
  'room:left': (data: { roomId: string }) => void;
  'room:created': (data: { room: Room }) => void;
  'room:deleted': (data: { roomId: string }) => void;
  'room:updated': (data: { roomId: string; updates: Partial<Room> }) => void;
  'room:member_joined': (data: { roomId: string; member: RoomMember }) => void;
  'room:member_left': (data: { roomId: string; userId: string; banned?: boolean }) => void;
  'room:member_role_updated': (data: { roomId: string; userId: string; role: string; updatedBy: string }) => void;
  // Message events
  'message:receive': (data: { message: Message }) => void;
  'message:updated': (data: { message: Message }) => void;
  'message:deleted': (data: { messageId: string }) => void;
  // User events
  'user:joined': (data: { userId: string; username: string }) => void;
  'user:left': (data: { userId: string; username: string }) => void;
  'user:typing': (data: { userId: string; username: string; roomId: string }) => void;
  'user:stopped-typing': (data: { userId: string; username: string; roomId: string }) => void;
  // Friend events
  'friend:status': (data: { userId: string; status: 'ONLINE' | 'AFK' | 'OFFLINE' }) => void;
  'friend:request_received': (data: FriendRequest) => void;
  'friend:request_accepted': (data: Friend) => void;
  'friend:removed': (data: { userId: string }) => void;
  // Error events
  'error': (data: { message: string }) => void;
}

interface Room {
  id: string;
  name: string;
  description: string | null;
  isPrivate: boolean;
  ownerId: string;
  isMember?: boolean;
  role?: string;
  createdAt: string;
}

interface RoomMember {
  id: string;
  userId: string;
  username: string;
  displayName: string | null;
  avatarUrl: string | null;
  role: string;
  status: string;
  joinedAt: string;
}

interface FriendRequest {
  id: string;
  userId: string;
  username: string;
  displayName: string | null;
  avatarUrl: string | null;
  requestText: string | null;
  createdAt: string;
}

export const useSocket = () => {
  const socketRef = useRef<Socket | null>(null);
  const queryClient = useQueryClient();
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [user, setUser] = useState<{ id: string; username: string } | null>(null);

  // Get auth state from Supabase
  useEffect(() => {
    const getAuthState = async () => {
      const { data: { session } } = await supabase.auth.getSession();
      setIsAuthenticated(!!session);
      if (session?.user) {
        setUser({
          id: session.user.id,
          username: session.user.user_metadata?.username || session.user.email?.split('@')[0] || 'user',
        });
      }
    };

    getAuthState();

    // Subscribe to auth changes
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event: any, session: any) => {
      setIsAuthenticated(!!session);
      if (session?.user) {
        setUser({
          id: session.user.id,
          username: session.user.user_metadata?.username || session.user.email?.split('@')[0] || 'user',
        });
      } else {
        setUser(null);
      }
    });

    return () => {
      subscription.unsubscribe();
    };
  }, []);

  const {
    addMessage,
    updateMessage,
    deleteMessage,
    addTypingUser,
    removeTypingUser,
    updateFriend,
    addFriend,
    removeFriend,
    rooms,
    setRooms,
    addRoom,
    updateRoom,
    removeRoom,
    currentRoom,
    messages,
  } = useChatStore();

  // Initialize socket connection
  useEffect(() => {
    if (!isAuthenticated || !user) {
      if (socketRef.current) {
        socketRef.current.disconnect();
        socketRef.current = null;
      }
      return;
    }

    // Get Supabase token for socket auth
    const getToken = async () => {
      const { data: { session } } = await supabase.auth.getSession();
      return session?.access_token;
    };

    getToken().then((token) => {
      if (!token) return;

      // Create socket connection
      const socket = io(API_URL || 'http://localhost:3000', {
        auth: { token },
        transports: ['websocket', 'polling'],
        reconnection: true,
        reconnectionAttempts: 5,
        reconnectionDelay: 1000,
      });

    socketRef.current = socket;

    // Connection events
    socket.on('connect', () => {
      console.log('Socket connected:', socket.id);
    });

    socket.on('disconnect', (reason) => {
      console.log('Socket disconnected:', reason);
    });

    socket.on('connect_error', (error) => {
      console.error('Socket connection error:', error.message);
    });

    // Room events
    socket.on('room:joined', (data: { roomId: string }) => {
      console.log('Joined room:', data.roomId);
    });

    socket.on('room:left', (data: { roomId: string }) => {
      console.log('Left room:', data.roomId);
    });

    // User events
    socket.on('user:joined', (data: { userId: string; username: string }) => {
      console.log('User joined:', data.username);
    });

    socket.on('user:left', (data: { userId: string; username: string }) => {
      console.log('User left:', data.username);
    });

    // Message events
    socket.on('message:receive', (data: { message: Message }) => {
      addMessage(data.message);

      // Show notification if not in the room or window not focused
      if (document.hidden && data.message.senderId !== user?.id) {
        // Could add notification sound here
      }
    });

    socket.on('message:updated', (data: { message: Message }) => {
      updateMessage(data.message.id, data.message);
    });

    socket.on('message:deleted', (data: { messageId: string }) => {
      deleteMessage(data.messageId);
    });

    // Message reactions - real-time
    socket.on('message:reaction_added', (data: { messageId: string; reaction: MessageReaction }) => {
      // Get the current message and add the reaction
      const currentMessage = messages.find(m => m.id === data.messageId);
      if (currentMessage) {
        const existingReactions = currentMessage.reactions || [];
        updateMessage(data.messageId, {
          ...currentMessage,
          reactions: [...existingReactions, data.reaction]
        });
      }
      // Also invalidate queries for consistency
      queryClient.invalidateQueries({ queryKey: ['messages', currentRoom?.id] });
    });

    socket.on('message:reaction_removed', (data: { messageId: string; userId: string; emoji: string }) => {
      // Remove the reaction from the message
      const currentMessage = messages.find(m => m.id === data.messageId);
      if (currentMessage && currentMessage.reactions) {
        updateMessage(data.messageId, {
          ...currentMessage,
          reactions: currentMessage.reactions.filter(
            r => !(r.userId === data.userId && r.emoji === data.emoji)
          )
        });
      }
      // Invalidate queries for consistency
      queryClient.invalidateQueries({ queryKey: ['messages', currentRoom?.id] });
    });

    // Typing events
    socket.on('user:typing', (data: { userId: string; username: string; roomId: string }) => {
      addTypingUser(data.roomId, data.username);
    });

    socket.on('user:stopped-typing', (data: { userId: string; username: string; roomId: string }) => {
      removeTypingUser(data.roomId, data.username);
    });

    // Friend status events
    socket.on('friend:status', (data: { userId: string; status: 'ONLINE' | 'AFK' | 'OFFLINE' }) => {
      updateFriend(data.userId, { status: data.status });
    });

    // Friend request received
    socket.on('friend:request_received', (data: FriendRequest) => {
      // Force immediate refetch of friend requests
      queryClient.invalidateQueries({ queryKey: ['friends', 'requests'], refetchType: 'all' });
      toast.success(`Friend request from ${data.username}`);
    });

    // Friend request accepted
    socket.on('friend:request_accepted', (data: Friend) => {
      // Add to friends list immediately
      addFriend(data);
      // Force immediate refetch to ensure consistency
      queryClient.invalidateQueries({ queryKey: ['friends'], refetchType: 'all' });
      queryClient.invalidateQueries({ queryKey: ['friends', 'requests'], refetchType: 'all' });
      toast.success(`You are now friends with ${data.username}`);
    });

    // Friend removed
    socket.on('friend:removed', (data: { userId: string }) => {
      removeFriend(data.userId);
      queryClient.invalidateQueries({ queryKey: ['friends'], refetchType: 'all' });
    });

    // Room events - Real-time updates
    socket.on('room:created', (data: { room: Room }) => {
      addRoom(data.room as any);
      queryClient.invalidateQueries({ queryKey: ['rooms', 'my'], refetchType: 'all' });
    });

    socket.on('room:deleted', (data: { roomId: string }) => {
      removeRoom(data.roomId);
      queryClient.invalidateQueries({ queryKey: ['rooms', 'my'], refetchType: 'all' });
      queryClient.invalidateQueries({ queryKey: ['rooms', 'public'], refetchType: 'all' });
    });

    socket.on('room:joined', (data: { roomId: string; room?: Room }) => {
      if (data.room) {
        addRoom(data.room as any);
        queryClient.invalidateQueries({ queryKey: ['rooms', 'my'], refetchType: 'all' });
        queryClient.invalidateQueries({ queryKey: ['rooms', 'public'], refetchType: 'all' });
      }
    });

    socket.on('room:left', (data: { roomId: string }) => {
      removeRoom(data.roomId);
      queryClient.invalidateQueries({ queryKey: ['rooms', 'my'], refetchType: 'all' });
    });

    socket.on('room:updated', (data: { roomId: string; updates: Partial<Room> }) => {
      updateRoom(data.roomId, data.updates as any);
      queryClient.invalidateQueries({ queryKey: ['rooms'], refetchType: 'all' });
    });

    socket.on('room:member_joined', (data: { roomId: string; member: RoomMember }) => {
      // Update room member count immediately
      const room = rooms.find(r => r.id === data.roomId);
      if (room) {
        updateRoom(data.roomId, { memberCount: (room.memberCount || 0) + 1 } as any);
      }
      queryClient.invalidateQueries({ queryKey: ['rooms', data.roomId], refetchType: 'all' });
    });

    socket.on('room:member_left', (data: { roomId: string; userId: string; banned?: boolean }) => {
      // Update room member count immediately
      const room = rooms.find(r => r.id === data.roomId);
      if (room) {
        updateRoom(data.roomId, { memberCount: Math.max((room.memberCount || 1) - 1, 0) } as any);
      }
      if (data.banned) {
        // Remove room from list if current user was banned
        removeRoom(data.roomId);
        toast(`You have been banned from the room`, { icon: '⚠️' });
      }
      queryClient.invalidateQueries({ queryKey: ['rooms', data.roomId], refetchType: 'all' });
    });

    socket.on('room:member_role_updated', (data: { roomId: string; userId: string; role: string }) => {
      queryClient.invalidateQueries({ queryKey: ['rooms', data.roomId], refetchType: 'all' });
    });

    // Error events
    socket.on('error', (data: { message: string }) => {
      toast.error(data.message);
    });

      // Cleanup on unmount
      return () => {
        socket.disconnect();
        socketRef.current = null;
      };
    });
  }, [isAuthenticated, user, addMessage, updateMessage, deleteMessage, addTypingUser, removeTypingUser, updateFriend, addFriend, removeFriend, rooms, addRoom, updateRoom, removeRoom, queryClient]);

  // Join room
  const joinRoom = useCallback((roomId: string) => {
    if (socketRef.current) {
      socketRef.current.emit('room:join', { roomId });
    }
  }, []);

  // Leave room
  const leaveRoom = useCallback((roomId: string) => {
    if (socketRef.current) {
      socketRef.current.emit('room:leave', { roomId });
    }
  }, []);

  // Update status
  const updateStatus = useCallback((status: 'ONLINE' | 'AFK' | 'OFFLINE') => {
    if (socketRef.current) {
      socketRef.current.emit('user:status', { status });
    }
  }, []);

  // Start typing
  const startTyping = useCallback((roomId: string) => {
    if (socketRef.current) {
      socketRef.current.emit('typing:start', { roomId });
    }
  }, []);

  // Stop typing
  const stopTyping = useCallback((roomId: string) => {
    if (socketRef.current) {
      socketRef.current.emit('typing:stop', { roomId });
    }
  }, []);

  return {
    socket: socketRef.current,
    joinRoom,
    leaveRoom,
    updateStatus,
    startTyping,
    stopTyping,
  };
};
