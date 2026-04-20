import React from 'react';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import { Crown, Shield, User } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { Avatar } from '../common/Avatar';
import { useSupabaseAuthStore } from '../../store/supabaseAuthStore';
import { roomsApi } from '../../services/api';
import { RoomMember } from '../../types';

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export interface MemberListProps {
  roomId: string;
  className?: string;
  onOpenSettings?: () => void;
}

export const MemberList: React.FC<MemberListProps> = ({ roomId, className, onOpenSettings }) => {
  const { user: currentUser } = useSupabaseAuthStore();
  void onOpenSettings; // Suppress unused warning
 const { data, isLoading } = useQuery({
    queryKey: ['room-members', roomId],
    queryFn: async () => {
      const response = await roomsApi.getMembers(roomId);
      return response.data;
    },
    enabled: !!roomId,
  });

  const members: RoomMember[] = data?.members || [];

  // Group members by status
  const onlineMembers = members.filter(
    (m) => m.status === 'ONLINE' || m.status === 'AFK'
  );
  const offlineMembers = members.filter((m) => m.status === 'OFFLINE');

  // Group by role for display
  const groupByRole = (memberList: RoomMember[]) => {
    const owners = memberList.filter((m) => m.role === 'OWNER');
    const admins = memberList.filter((m) => m.role === 'ADMIN');
    const regular = memberList.filter((m) => m.role === 'MEMBER');
    return { owners, admins, regular };
  };

  const renderMemberGroup = (
    title: string,
    memberList: RoomMember[],
    icon?: React.ReactNode
  ) => {
    if (memberList.length === 0) return null;

    return (
      <div className="mb-4">
        <h4 className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-2 px-2 flex items-center gap-1">
          {icon}
          {title} — {memberList.length}
        </h4>
        <div className="space-y-1">
          {memberList.map((member) => (
            <div
              key={member.id}
              className="flex items-center gap-3 px-2 py-1.5 rounded-lg hover:bg-gray-50 transition-colors"
            >
              <Avatar
                src={member.avatarUrl}
                alt={member.username}
                size="sm"
                status={member.status}
                fallbackText={member.displayName || member.username}
              />
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-gray-900 truncate">
                  {member.displayName || member.username}
                  {member.userId === currentUser?.id && (
                    <span className="text-gray-400 ml-1">(You)</span>
                  )}
                </p>
                <p className="text-xs text-gray-500 capitalize">
                  {member.role.toLowerCase()}
                </p>
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  };

  if (isLoading) {
    return (
      <div className={cn('p-4', className)}>
        <div className="flex items-center justify-center">
          <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-primary-600" />
        </div>
      </div>
    );
  }

  const onlineGrouped = groupByRole(onlineMembers);
  const offlineGrouped = groupByRole(offlineMembers);

  return (
    <div className={cn('h-full flex flex-col', className)}>
      <div className="p-4 border-b border-gray-200">
        <h3 className="text-sm font-semibold text-gray-900 uppercase tracking-wider">
          Members ({members.length})
        </h3>
      </div>

      <div className="flex-1 overflow-y-auto p-3 scrollbar-thin">
        {/* Online members */}
        {onlineMembers.length > 0 && (
          <>
            <h4 className="text-xs font-medium text-green-600 mb-2 px-2">
              Online — {onlineMembers.length}
            </h4>
            {renderMemberGroup(
              'Owner',
              onlineGrouped.owners,
              <Crown className="w-3 h-3 text-yellow-500" />
            )}
            {renderMemberGroup(
              'Admins',
              onlineGrouped.admins,
              <Shield className="w-3 h-3 text-primary-500" />
            )}
            {renderMemberGroup(
              'Members',
              onlineGrouped.regular,
              <User className="w-3 h-3 text-gray-400" />
            )}
          </>
        )}

        {/* Offline members */}
        {offlineMembers.length > 0 && (
          <>
            {onlineMembers.length > 0 && (
              <hr className="my-4 border-gray-200" />
            )}
            <h4 className="text-xs font-medium text-gray-400 mb-2 px-2">
              Offline — {offlineMembers.length}
            </h4>
            {renderMemberGroup(
              'Owner',
              offlineGrouped.owners,
              <Crown className="w-3 h-3 text-yellow-500" />
            )}
            {renderMemberGroup(
              'Admins',
              offlineGrouped.admins,
              <Shield className="w-3 h-3 text-primary-500" />
            )}
            {renderMemberGroup(
              'Members',
              offlineGrouped.regular,
              <User className="w-3 h-3 text-gray-400" />
            )}
          </>
        )}

        {members.length === 0 && (
          <p className="text-sm text-gray-500 text-center py-4">
            No members
          </p>
        )}
      </div>
    </div>
  );
};

export default MemberList;
