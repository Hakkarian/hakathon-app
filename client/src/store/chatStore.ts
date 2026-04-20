import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { Room, Message, Friend, DMRoom } from '../types';

interface ChatState {
  // Rooms
  rooms: Room[];
  currentRoom: Room | null;
  roomMembers: Map<string, { username: string; status: string }[]>;

  // Messages
  messages: Message[];
  messagesMap: Map<string, Message>;
  hasMoreMessages: boolean;
  isLoadingMessages: boolean;
  replyingTo: Message | null;
  editingMessage: Message | null;

  // Friends & DMs
  friends: Friend[];
  dmRooms: DMRoom[];
  currentDMRoom: DMRoom | null;

  // Typing
  typingUsers: Map<string, string[]>; // roomId -> array of usernames

  // Actions
  setRooms: (rooms: Room[]) => void;
  setCurrentRoom: (room: Room | null) => void;
  setRoomMembers: (roomId: string, members: { username: string; status: string }[]) => void;
  addRoom: (room: Room) => void;
  updateRoom: (roomId: string, updates: Partial<Room>) => void;
  removeRoom: (roomId: string) => void;

  setMessages: (messages: Message[], append?: boolean, hasMore?: boolean) => void;
  addMessage: (message: Message) => void;
  updateMessage: (messageId: string, updates: Partial<Message>) => void;
  deleteMessage: (messageId: string) => void;
  setHasMoreMessages: (hasMore: boolean) => void;
  setLoadingMessages: (loading: boolean) => void;
  setReplyingTo: (message: Message | null) => void;
  setEditingMessage: (message: Message | null) => void;
  clearMessages: () => void;

  setFriends: (friends: Friend[]) => void;
  updateFriend: (userId: string, updates: Partial<Friend>) => void;
  addFriend: (friend: Friend) => void;
  removeFriend: (friendId: string) => void;

  setDMRooms: (rooms: DMRoom[]) => void;
  setCurrentDMRoom: (room: DMRoom | null) => void;
  updateDMRoom: (roomId: string, updates: Partial<DMRoom>) => void;

  setTypingUsers: (roomId: string, users: string[]) => void;
  addTypingUser: (roomId: string, username: string) => void;
  removeTypingUser: (roomId: string, username: string) => void;

  getUnreadCount: (roomId: string) => number;
}

export const useChatStore = create<ChatState>()(
  persist(
    (set, get) => ({
      rooms: [],
      currentRoom: null,
      roomMembers: new Map(),

      messages: [],
      messagesMap: new Map(),
      hasMoreMessages: true,
      isLoadingMessages: false,
      replyingTo: null,
      editingMessage: null,

      friends: [],
      dmRooms: [],
      currentDMRoom: null,

      typingUsers: new Map(),

      setRooms: (rooms) => set({ rooms }),

      setCurrentRoom: (room) => {
        set({ currentRoom: room, currentDMRoom: null });
        if (room) {
          // Clear messages and reset reply/editing state
          set({
            messages: [],
            messagesMap: new Map(),
            hasMoreMessages: true,
            replyingTo: null,
            editingMessage: null,
          });
        }
      },

      setRoomMembers: (roomId, members) => {
        const roomMembers = new Map(get().roomMembers);
        roomMembers.set(roomId, members);
        set({ roomMembers });
      },

      addRoom: (room) => set({ rooms: [room, ...get().rooms] }),

      updateRoom: (roomId, updates) => {
        set({
          rooms: get().rooms.map((r) =>
            r.id === roomId ? { ...r, ...updates } : r
          ),
        });
        if (get().currentRoom?.id === roomId) {
          set({ currentRoom: { ...get().currentRoom!, ...updates } });
        }
      },

      removeRoom: (roomId) => {
        set({
          rooms: get().rooms.filter((r) => r.id !== roomId),
          currentRoom: get().currentRoom?.id === roomId ? null : get().currentRoom,
        });
      },

      setMessages: (messages, append = false, hasMore = true) => {
        const messagesMap = new Map(get().messagesMap);
        messages.forEach((m) => messagesMap.set(m.id, m));

        if (append) {
          set({
            messages: [...get().messages, ...messages],
            messagesMap,
            hasMoreMessages: hasMore,
          });
        } else {
          set({
            messages,
            messagesMap,
            hasMoreMessages: hasMore,
          });
        }
      },

      addMessage: (message) => {
        const messagesMap = new Map(get().messagesMap);
        messagesMap.set(message.id, message);
        set({
          messages: [...get().messages, message],
          messagesMap,
        });
      },

      updateMessage: (messageId, updates) => {
        const existing = get().messagesMap.get(messageId);
        if (existing) {
          const updated = { ...existing, ...updates };
          const messagesMap = new Map(get().messagesMap);
          messagesMap.set(messageId, updated);
          set({
            messages: get().messages.map((m) =>
              m.id === messageId ? updated : m
            ),
            messagesMap,
          });
        }
      },

      deleteMessage: (messageId) => {
        const messagesMap = new Map(get().messagesMap);
        messagesMap.delete(messageId);
        set({
          messages: get().messages.filter((m) => m.id !== messageId),
          messagesMap,
        });
      },

      setHasMoreMessages: (hasMore) => set({ hasMoreMessages: hasMore }),
      setLoadingMessages: (loading) => set({ isLoadingMessages: loading }),
      setReplyingTo: (message) => set({ replyingTo: message }),
      setEditingMessage: (message) => set({ editingMessage: message }),

      clearMessages: () =>
        set({
          messages: [],
          messagesMap: new Map(),
          hasMoreMessages: true,
          replyingTo: null,
          editingMessage: null,
        }),

      setFriends: (friends) => set({ friends }),
      updateFriend: (userId, updates) => {
        set({
          friends: get().friends.map((f) =>
            f.userId === userId ? { ...f, ...updates } : f
          ),
        });
      },
      addFriend: (friend) => set({ friends: [...get().friends, friend] }),
      removeFriend: (friendId) => {
        set({
          friends: get().friends.filter((f) => f.userId !== friendId),
        });
      },

      setDMRooms: (rooms) => set({ dmRooms: rooms }),
      setCurrentDMRoom: (room) => {
        set({ currentDMRoom: room, currentRoom: null });
        if (room) {
          set({
            messages: [],
            messagesMap: new Map(),
            hasMoreMessages: true,
            replyingTo: null,
            editingMessage: null,
          });
        }
      },
      updateDMRoom: (roomId, updates) => {
        set({
          dmRooms: get().dmRooms.map((r) =>
            r.id === roomId ? { ...r, ...updates } : r
          ),
        });
        if (get().currentDMRoom?.id === roomId) {
          set({ currentDMRoom: { ...get().currentDMRoom!, ...updates } });
        }
      },

      setTypingUsers: (roomId, users) => {
        const typingUsers = new Map(get().typingUsers);
        typingUsers.set(roomId, users);
        set({ typingUsers });
      },

      addTypingUser: (roomId, username) => {
        const typingUsers = new Map(get().typingUsers);
        const current = typingUsers.get(roomId) || [];
        if (!current.includes(username)) {
          current.push(username);
          typingUsers.set(roomId, current);
          set({ typingUsers });
        }
      },

      removeTypingUser: (roomId, username) => {
        const typingUsers = new Map(get().typingUsers);
        const current = typingUsers.get(roomId) || [];
        const filtered = current.filter((u) => u !== username);
        typingUsers.set(roomId, filtered);
        set({ typingUsers });
      },

      getUnreadCount: (roomId) => {
        const room = get().rooms.find((r) => r.id === roomId);
        return room?.unreadCount || 0;
      },
    }),
    {
      name: 'chat-storage',
      partialize: (state) => ({
        // Don't persist rooms - fetch fresh from server to avoid showing rooms user is not a member of
        
        friends: state.friends,
        dmRooms: state.dmRooms,
      }),
    }
  )
);
