import React, { useState } from 'react';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import { Search, Plus, Hash, Lock, Users, LogOut } from 'lucide-react';
import { useRooms } from '../../hooks/useRooms';
import { useChatStore } from '../../store/chatStore';
import { useSupabaseAuthStore } from '../../store/supabaseAuthStore';
import { Room } from '../../types';

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export interface RoomListProps {
  className?: string;
  onCreateRoom?: () => void;
}

export const RoomList: React.FC<RoomListProps> = ({ className, onCreateRoom }) => {
  const [filter, setFilter] = useState('');
  const [showPublic, setShowPublic] = useState(false);
  const {
    rooms,
    publicRooms,
    currentRoom,
    isLoading,
    selectRoom,
    joinRoom,
  } = useRooms();
  const { signOut, user } = useSupabaseAuthStore();

  // Filter rooms - handle undefined values, only show rooms where user is a member
  const filteredMyRooms = (rooms || [])
    .filter((room) => room?.isMember === true)
    .filter((room) =>
      room?.name?.toLowerCase().includes(filter.toLowerCase())
    );

  const filteredPublicRooms = (publicRooms || []).filter(
    (room: Room) =>
      room &&
      room.name &&
      room.name.toLowerCase().includes(filter.toLowerCase()) &&
      !(rooms || []).some((r) => r && r.id === room.id)
  );

  const handleRoomClick = (room: Room) => {
    if (!room) return;
    if (room.isMember) {
      selectRoom(room);
    } else {
      // Join room first
      joinRoom(room.id);
    }
  };

  return (
    <div className={cn('flex flex-col h-full', className)}>
      {/* Header */}
      <div className="p-4 border-b border-gray-200">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h2 className="text-lg font-semibold text-gray-900">Rooms</h2>
            {user && (
              <p className="text-xs text-gray-500">
                @{user.user_metadata?.username || user.email?.split('@')[0] || 'user'}
              </p>
            )}
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={onCreateRoom}
              className="p-2 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded-lg transition-colors"
              title="Create new room"
            >
              <Plus className="w-5 h-5" />
            </button>
            <button
              onClick={signOut}
              className="p-2 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
              title="Sign out"
            >
              <LogOut className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Search */}
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
          <input
            type="text"
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            placeholder="Search rooms..."
            className="w-full pl-9 pr-4 py-2 text-sm bg-gray-100 border-0 rounded-lg focus:ring-2 focus:ring-primary-500 focus:bg-white"
          />
        </div>

        {/* Tabs */}
        <div className="flex mt-4 border-b border-gray-200">
          <button
            onClick={() => setShowPublic(false)}
            className={cn(
              'flex-1 pb-2 text-sm font-medium border-b-2 transition-colors',
              !showPublic
                ? 'text-primary-600 border-primary-600'
                : 'text-gray-500 border-transparent hover:text-gray-700'
            )}
          >
            My Rooms
          </button>
          <button
            onClick={() => setShowPublic(true)}
            className={cn(
              'flex-1 pb-2 text-sm font-medium border-b-2 transition-colors',
              showPublic
                ? 'text-primary-600 border-primary-600'
                : 'text-gray-500 border-transparent hover:text-gray-700'
            )}
          >
            Public
          </button>
        </div>
      </div>

      {/* Room list */}
      <div className="flex-1 overflow-y-auto p-2">
        {isLoading ? (
          <div className="flex items-center justify-center p-4">
            <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-primary-600" />
          </div>
        ) : (
          <div className="space-y-1">
            {(showPublic ? filteredPublicRooms : filteredMyRooms).length ===
            0 ? (
              <p className="text-sm text-gray-500 text-center py-8">
                {showPublic
                  ? 'No public rooms available'
                  : 'No rooms yet. Create one!'}
              </p>
            ) : (
              (showPublic ? filteredPublicRooms : filteredMyRooms).map(
                (room: Room) => {
                  const isActive = currentRoom?.id === room.id;
                  const isMember = room.isMember;

                  return (
                    <button
                      key={room.id}
                      onClick={() => handleRoomClick(room)}
                      className={cn(
                        'w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-left transition-colors group',
                        isActive
                          ? 'bg-primary-100 text-primary-900'
                          : 'text-gray-700 hover:bg-gray-100'
                      )}
                    >
                      {room.isPrivate ? (
                        <Lock
                          className={cn(
                            'w-4 h-4 flex-shrink-0',
                            isActive ? 'text-primary-600' : 'text-gray-400'
                          )}
                        />
                      ) : (
                        <Hash
                          className={cn(
                            'w-4 h-4 flex-shrink-0',
                            isActive ? 'text-primary-600' : 'text-gray-400'
                          )}
                        />
                      )}

                      <div className="flex-1 min-w-0">
                        <p
                          className={cn(
                            'font-medium truncate',
                            isActive ? 'text-primary-900' : 'text-gray-900'
                          )}
                        >
                          {room.name}
                        </p>
                        {room.description && (
                          <p className="text-xs text-gray-500 truncate">
                            {room.description}
                          </p>
                        )}
                      </div>

                      <div className="flex items-center gap-2">
                        {room.memberCount !== undefined && (
                          <span
                            className={cn(
                              'flex items-center gap-1 text-xs',
                              isActive ? 'text-primary-700' : 'text-gray-500'
                            )}
                          >
                            <Users className="w-3 h-3" />
                            {room.memberCount}
                          </span>
                        )}

                        {room.unreadCount ? (
                          <span className="bg-red-500 text-white text-xs font-medium px-2 py-0.5 rounded-full min-w-[20px] text-center">
                            {room.unreadCount > 99
                              ? '99+'
                              : room.unreadCount}
                          </span>
                        ) : null}

                        {!isMember && showPublic && (
                          <span className="text-xs text-primary-600 font-medium">
                            Join
                          </span>
                        )}
                      </div>
                    </button>
                  );
                }
              )
            )}
          </div>
        )}
      </div>
    </div>
  );
};

export default RoomList;
