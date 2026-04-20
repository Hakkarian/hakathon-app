import React, { useState } from 'react';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import { Lock, Globe, Loader2 } from 'lucide-react';
import { Modal } from '../common/Modal';
import { Button } from '../common/Button';
import { Input } from '../common/Input';
import { useRooms } from '../../hooks/useRooms';

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export interface CreateRoomModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const CreateRoomModal: React.FC<CreateRoomModalProps> = ({
  isOpen,
  onClose,
}) => {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [isPrivate, setIsPrivate] = useState(false);
  const { createRoom, isCreating } = useRooms();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    await createRoom({
      name: name.trim(),
      description: description.trim() || undefined,
      isPrivate,
    });
    // Close modal and reset form on success
    onClose();
    setName('');
    setDescription('');
    setIsPrivate(false);
  };

  const handleClose = () => {
    if (!isCreating) {
      setName('');
      setDescription('');
      setIsPrivate(false);
      onClose();
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={handleClose}
      title="Create New Room"
      description="Create a new room to chat with others"
      size="md"
      footer={
        <>
          <Button variant="secondary" onClick={handleClose} disabled={isCreating}>
            Cancel
          </Button>
          <Button
            variant="primary"
            onClick={handleSubmit}
            isLoading={isCreating}
            disabled={!name.trim() || isCreating}
          >
            Create Room
          </Button>
        </>
      }
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <Input
          label="Room Name"
          placeholder="e.g., General Chat"
          value={name}
          onChange={(e) => setName(e.target.value)}
          required
          autoFocus
        />

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">
            Description (optional)
          </label>
          <textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="What's this room about?"
            rows={3}
            className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-primary-500 resize-none"
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-3">
            Room Visibility
          </label>
          <div className="grid grid-cols-2 gap-4">
            <button
              type="button"
              onClick={() => setIsPrivate(false)}
              className={cn(
                'flex flex-col items-center p-4 border-2 rounded-lg transition-colors',
                !isPrivate
                  ? 'border-primary-500 bg-primary-50 text-primary-700'
                  : 'border-gray-200 hover:border-gray-300 text-gray-600'
              )}
            >
              <Globe className="w-8 h-8 mb-2" />
              <span className="font-medium">Public</span>
              <span className="text-xs mt-1">Anyone can join</span>
            </button>
            <button
              type="button"
              onClick={() => setIsPrivate(true)}
              className={cn(
                'flex flex-col items-center p-4 border-2 rounded-lg transition-colors',
                isPrivate
                  ? 'border-primary-500 bg-primary-50 text-primary-700'
                  : 'border-gray-200 hover:border-gray-300 text-gray-600'
              )}
            >
              <Lock className="w-8 h-8 mb-2" />
              <span className="font-medium">Private</span>
              <span className="text-xs mt-1">Invitation only</span>
            </button>
          </div>
        </div>
      </form>
    </Modal>
  );
};

export default CreateRoomModal;
