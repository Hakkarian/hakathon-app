import React, { useState } from 'react';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import { Users, Shield, UserX, Loader2, Crown, UserMinus, Ban } from 'lucide-react';
import { differenceInMinutes, formatDistanceToNow } from 'date-fns';
import { Modal } from '../common/Modal';
import { Button } from '../common/Button';
import { Avatar } from '../common/Avatar';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { roomsApi } from '../../services/api';
import { Room } from '../../types';
import toast from 'react-hot-toast';

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export interface RoomSettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  room: Room;
}

type TabType = 'members' | 'bans';

export const RoomSettingsModal: React.FC<RoomSettingsModalProps> = ({
  isOpen,
  onClose,
  room,
}) => {
  const [activeTab, setActiveTab] = useState<TabType>('members');
  const [banReason, setBanReason] = useState('');
  const [banningUserId, setBanningUserId] = useState<string | null>(null);
  const queryClient = useQueryClient();

  const isOwner = room.role === 'OWNER';
  const isAdmin = room.role === 'ADMIN';

  // Fetch members
  const { data: membersData, isLoading: isLoadingMembers } = useQuery({
    queryKey: ['room-members', room.id],
    queryFn: async () => {
      const response = await roomsApi.getMembers(room.id);
      return response.data;
    },
    enabled: isOpen,
  });

  // Fetch banned users
  const { data: bansData, isLoading: isLoadingBans } = useQuery({
    queryKey: ['room-bans', room.id],
    queryFn: async () => {
      const response = await roomsApi.getBannedUsers(room.id);
      return response.data;
    },
    enabled: isOpen && activeTab === 'bans',
  });

  // Update role mutation
  const updateRoleMutation = useMutation({
    mutationFn: async ({ userId, role }: { userId: string; role: 'ADMIN' | 'MEMBER' }) => {
      await roomsApi.updateMemberRole(room.id, userId, role);
    },
    onSuccess: () => {
      toast.success('Role updated successfully');
      queryClient.invalidateQueries({ queryKey: ['room-members', room.id] });
    },
    onError: (error: any) => {
      toast.error(error.response?.data?.error || 'Failed to update role');
    },
  });

  // Ban user mutation
  const banUserMutation = useMutation({
    mutationFn: async ({ userId, reason }: { userId: string; reason?: string }) => {
      await roomsApi.banUser(room.id, userId, reason);
    },
    onSuccess: () => {
      toast.success('User banned successfully');
      setBanningUserId(null);
      setBanReason('');
      queryClient.invalidateQueries({ queryKey: ['room-members', room.id] });
      queryClient.invalidateQueries({ queryKey: ['room-bans', room.id] });
    },
    onError: (error: any) => {
      toast.error(error.response?.data?.error || 'Failed to ban user');
    },
  });

  // Unban user mutation
  const unbanUserMutation = useMutation({
    mutationFn: async (userId: string) => {
      await roomsApi.unbanUser(room.id, userId);
    },
    onSuccess: () => {
      toast.success('User unbanned successfully');
      queryClient.invalidateQueries({ queryKey: ['room-bans', room.id] });
    },
    onError: (error: any) => {
      toast.error(error.response?.data?.error || 'Failed to unban user');
    },
  });

  // Remove member mutation
  const removeMemberMutation = useMutation({
    mutationFn: async (userId: string) => {
      await roomsApi.removeMember(room.id, userId);
    },
    onSuccess: () => {
      toast.success('Member removed successfully');
      queryClient.invalidateQueries({ queryKey: ['room-members', room.id] });
    },
    onError: (error: any) => {
      toast.error(error.response?.data?.error || 'Failed to remove member');
    },
  });

  const members = membersData?.members || [];
  const bannedUsers = bansData?.bans || [];

  // Group members by role
  const owners = members.filter((m: any) => m.role === 'OWNER');
  const admins = members.filter((m: any) => m.role === 'ADMIN');
  const regularMembers = members.filter((m: any) => m.role === 'MEMBER');

  const handlePromoteDemote = (userId: string, currentRole: string) => {
    if (currentRole === 'ADMIN') {
      updateRoleMutation.mutate({ userId, role: 'MEMBER' });
    } else {
      updateRoleMutation.mutate({ userId, role: 'ADMIN' });
    }
  };

  const handleBan = (userId: string) => {
    if (!banReason.trim()) {
      toast.error('Please provide a ban reason');
      return;
    }
    banUserMutation.mutate({ userId, reason: banReason.trim() });
  };

  const handleRemove = (userId: string) => {
    if (confirm('Are you sure you want to remove this member?')) {
      removeMemberMutation.mutate(userId);
    }
  };

  const renderMemberItem = (member: any) => {
    const canManage = isOwner || (isAdmin && member.role !== 'OWNER');
    const isSelf = member.userId === room.ownerId;

    return (
      <div key={member.id} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
        <div className="flex items-center gap-3">
          <Avatar
            src={member.avatarUrl}
            alt={member.username}
            size="sm"
            status={member.status}
            fallbackText={member.displayName || member.username}
          />
          <div>
            <p className="text-sm font-medium text-gray-900">
              {member.displayName || member.username}
              {isSelf && <span className="text-gray-400 ml-1">(You)</span>}
            </p>
            <p className="text-xs text-gray-500 capitalize">{member.role.toLowerCase()}</p>
          </div>
        </div>

        {canManage && !isSelf && (
          <div className="flex items-center gap-1">
            {isOwner && member.role !== 'OWNER' && (
              <button
                onClick={() => handlePromoteDemote(member.userId, member.role)}
                disabled={updateRoleMutation.isPending}
                className="p-2 text-gray-400 hover:text-primary-600 hover:bg-primary-50 rounded-lg transition-colors"
                title={member.role === 'ADMIN' ? 'Demote to member' : 'Promote to admin'}
              >
                {member.role === 'ADMIN' ? (
                  <UserMinus className="w-4 h-4" />
                ) : (
                  <Crown className="w-4 h-4" />
                )}
              </button>
            )}
            <button
              onClick={() => setBanningUserId(member.userId)}
              className="p-2 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
              title="Ban user"
            >
              <Ban className="w-4 h-4" />
            </button>
            <button
              onClick={() => handleRemove(member.userId)}
              disabled={removeMemberMutation.isPending}
              className="p-2 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
              title="Remove member"
            >
              <UserX className="w-4 h-4" />
            </button>
          </div>
        )}
      </div>
    );
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Room Settings"
      size="lg"
      footer={
        <Button variant="secondary" onClick={onClose}>
          Close
        </Button>
      }
    >
      <div className="space-y-6">
        {/* Room Info */}
        <div className="p-4 bg-gray-50 rounded-lg">
          <h3 className="font-semibold text-gray-900">{room.name}</h3>
          {room.description && (
            <p className="text-sm text-gray-600 mt-1">{room.description}</p>
          )}
          <div className="flex gap-4 mt-2 text-sm text-gray-500">
            <span>{members.length} members</span>
            <span>{bannedUsers.length} banned</span>
          </div>
        </div>

        {/* Tabs */}
        <div className="border-b border-gray-200">
          <nav className="flex space-x-8">
            <button
              onClick={() => setActiveTab('members')}
              className={cn(
                'py-2 px-1 border-b-2 font-medium text-sm flex items-center gap-2',
                activeTab === 'members'
                  ? 'border-primary-500 text-primary-600'
                  : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
              )}
            >
              <Users className="w-4 h-4" />
              Members
            </button>
            <button
              onClick={() => setActiveTab('bans')}
              className={cn(
                'py-2 px-1 border-b-2 font-medium text-sm flex items-center gap-2',
                activeTab === 'bans'
                  ? 'border-primary-500 text-primary-600'
                  : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
              )}
            >
              <Shield className="w-4 h-4" />
              Banned Users
            </button>
          </nav>
        </div>

        {/* Members Tab */}
        {activeTab === 'members' && (
          <div className="space-y-4 max-h-96 overflow-y-auto">
            {isLoadingMembers ? (
              <div className="flex items-center justify-center py-8">
                <Loader2 className="w-8 h-8 animate-spin text-primary-600" />
              </div>
            ) : (
              <>
                {/* Owners */}
                {owners.length > 0 && (
                  <div>
                    <h4 className="text-sm font-medium text-gray-700 mb-2">Owner</h4>
                    <div className="space-y-2">{owners.map(renderMemberItem)}</div>
                  </div>
                )}

                {/* Admins */}
                {admins.length > 0 && (
                  <div>
                    <h4 className="text-sm font-medium text-gray-700 mb-2">Admins</h4>
                    <div className="space-y-2">{admins.map(renderMemberItem)}</div>
                  </div>
                )}

                {/* Regular Members */}
                {regularMembers.length > 0 && (
                  <div>
                    <h4 className="text-sm font-medium text-gray-700 mb-2">Members</h4>
                    <div className="space-y-2">{regularMembers.map(renderMemberItem)}</div>
                  </div>
                )}
              </>
            )}
          </div>
        )}

        {/* Bans Tab */}
        {activeTab === 'bans' && (
          <div className="space-y-4 max-h-96 overflow-y-auto">
            {isLoadingBans ? (
              <div className="flex items-center justify-center py-8">
                <Loader2 className="w-8 h-8 animate-spin text-primary-600" />
              </div>
            ) : bannedUsers.length === 0 ? (
              <p className="text-center text-gray-500 py-8">No banned users</p>
            ) : (
              <div className="space-y-2">
                {bannedUsers.map((ban: any) => (
                  <div key={ban.id} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                    <div className="flex items-center gap-3">
                      <Avatar
                        src={ban.avatarUrl}
                        alt={ban.username}
                        size="sm"
                        fallbackText={ban.displayName || ban.username}
                      />
                      <div>
                        <p className="text-sm font-medium text-gray-900">
                          {ban.displayName || ban.username}
                        </p>
                        <p className="text-xs text-gray-500">
                          Banned {formatDistanceToNow(new Date(ban.bannedAt))} ago
                          {ban.reason && <span className="block mt-0.5">Reason: {ban.reason}</span>}
                        </p>
                      </div>
                    </div>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => unbanUserMutation.mutate(ban.userId)}
                      isLoading={unbanUserMutation.isPending}
                    >
                      Unban
                    </Button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Ban Reason Modal */}
      {banningUserId && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center">
          <div className="bg-white rounded-lg p-6 max-w-md w-full mx-4">
            <h3 className="text-lg font-semibold text-gray-900 mb-4">Ban User</h3>
            <p className="text-sm text-gray-600 mb-4">Please provide a reason for banning this user.</p>
            <textarea
              value={banReason}
              onChange={(e) => setBanReason(e.target.value)}
              placeholder="Ban reason (optional but recommended)"
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-primary-500 resize-none"
              rows={3}
            />
            <div className="flex gap-3 mt-4">
              <button
                onClick={() => {
                  setBanningUserId(null);
                  setBanReason('');
                }}
                className="flex-1 px-4 py-2 bg-gray-200 text-gray-800 rounded-lg font-medium hover:bg-gray-300 transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={() => banningUserId && handleBan(banningUserId)}
                disabled={banUserMutation.isPending}
                className="flex-1 px-4 py-2 bg-red-600 text-white rounded-lg font-medium hover:bg-red-700 transition-colors disabled:opacity-50"
              >
                {banUserMutation.isPending ? 'Banning...' : 'Ban User'}
              </button>
            </div>
          </div>
        </div>
      )}
    </Modal>
  );
};

export default RoomSettingsModal;
