import { useState } from 'react';
import { RoomList } from './RoomList';
import { MessageList } from './MessageList';
import { MessageInput } from './MessageInput';
import { MemberList } from './MemberList';
import { CreateRoomModal } from './CreateRoomModal';
import { RoomSettingsModal } from './RoomSettingsModal';
import { useChatStore } from '../../store/chatStore';

export const ChatLayout = () => {
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showSettingsModal, setShowSettingsModal] = useState(false);
  const currentRoom = useChatStore((state) => state.currentRoom);

  return (
    <div className="flex h-screen bg-gray-50">
      {/* Left Sidebar - Room List */}
      <RoomList onCreateRoom={() => setShowCreateModal(true)} />

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col">
        {currentRoom ? (
          <>
            <MessageList roomId={currentRoom.id} />
            <MessageInput roomId={currentRoom.id} />
          </>
        ) : (
          <div className="flex-1 flex items-center justify-center text-gray-500">
            Select a room to start chatting
          </div>
        )}
      </div>

      {/* Right Sidebar - Members */}
      {currentRoom && (
        <MemberList
          roomId={currentRoom.id}
          onOpenSettings={() => setShowSettingsModal(true)}
        />
      )}

      {/* Modals */}
      <CreateRoomModal
        isOpen={showCreateModal}
        onClose={() => setShowCreateModal(false)}
      />
      {currentRoom && (
        <RoomSettingsModal
          isOpen={showSettingsModal}
          room={currentRoom}
          onClose={() => setShowSettingsModal(false)}
        />
      )}
    </div>
  );
};
