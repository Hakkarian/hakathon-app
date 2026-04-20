import { useCallback, useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { friendsApi } from '../services/api';
import { useChatStore } from '../store/chatStore';
import { Friend, FriendRequest } from '../types';
import toast from 'react-hot-toast';

export const useFriends = () => {
  const queryClient = useQueryClient();
  const { friends, setFriends, addFriend, removeFriend: removeFriendFromStore } = useChatStore();
  const [searchQuery, setSearchQuery] = useState('');
  const [showAddModal, setShowAddModal] = useState(false);

  // Fetch friends list
  const {
    data: friendsData,
    isLoading: isLoadingFriends,
    error: friendsError,
    refetch: refetchFriends,
  } = useQuery({
    queryKey: ['friends'],
    queryFn: async () => {
      const response = await friendsApi.getFriends();
      setFriends(response.data.friends);
      return response.data;
    },
    staleTime: 2 * 60 * 1000, // 2 minutes
  });

  // Fetch pending friend requests
  const {
    data: pendingRequestsData,
    isLoading: isLoadingRequests,
    error: requestsError,
    refetch: refetchRequests,
  } = useQuery({
    queryKey: ['friends', 'requests'],
    queryFn: async () => {
      const response = await friendsApi.getPendingRequests();
      return response.data;
    },
    staleTime: 1 * 60 * 1000, // 1 minute
  });

  // Send friend request mutation
  const sendRequestMutation = useMutation({
    mutationFn: async ({ username, requestText }: { username: string; requestText?: string }) => {
      const response = await friendsApi.sendRequest(username, requestText);
      return response.data;
    },
    onSuccess: () => {
      toast.success('Friend request sent');
      setShowAddModal(false);
      setSearchQuery('');
      queryClient.invalidateQueries({ queryKey: ['friends', 'requests'] });
    },
    onError: (error: any) => {
      toast.error(error.response?.data?.error || 'Failed to send friend request');
    },
  });

  // Accept friend request mutation
  const acceptRequestMutation = useMutation({
    mutationFn: async (requestId: string) => {
      const response = await friendsApi.acceptRequest(requestId);
      return response.data;
    },
    onSuccess: (data) => {
      toast.success('Friend request accepted');
      addFriend(data.friend);
      queryClient.invalidateQueries({ queryKey: ['friends', 'requests'] });
      queryClient.invalidateQueries({ queryKey: ['friends'] });
    },
    onError: (error: any) => {
      toast.error(error.response?.data?.error || 'Failed to accept friend request');
    },
  });

  // Reject friend request mutation
  const rejectRequestMutation = useMutation({
    mutationFn: async (requestId: string) => {
      await friendsApi.rejectRequest(requestId);
      return requestId;
    },
    onSuccess: () => {
      toast.success('Friend request rejected');
      queryClient.invalidateQueries({ queryKey: ['friends', 'requests'] });
    },
    onError: (error: any) => {
      toast.error(error.response?.data?.error || 'Failed to reject friend request');
    },
  });

  // Remove friend mutation
  const removeFriendMutation = useMutation({
    mutationFn: async (friendId: string) => {
      await friendsApi.removeFriend(friendId);
      return friendId;
    },
    onSuccess: (friendId) => {
      removeFriendFromStore(friendId);
      toast.success('Friend removed');
      queryClient.invalidateQueries({ queryKey: ['friends'] });
    },
    onError: (error: any) => {
      toast.error(error.response?.data?.error || 'Failed to remove friend');
    },
  });

  // Block user mutation
  const blockUserMutation = useMutation({
    mutationFn: async (userId: string) => {
      await friendsApi.blockUser(userId);
      return userId;
    },
    onSuccess: () => {
      toast.success('User blocked');
      queryClient.invalidateQueries({ queryKey: ['friends'] });
    },
    onError: (error: any) => {
      toast.error(error.response?.data?.error || 'Failed to block user');
    },
  });

  // Unblock user mutation
  const unblockUserMutation = useMutation({
    mutationFn: async (userId: string) => {
      await friendsApi.unblockUser(userId);
      return userId;
    },
    onSuccess: () => {
      toast.success('User unblocked');
      queryClient.invalidateQueries({ queryKey: ['friends', 'blocked'] });
    },
    onError: (error: any) => {
      toast.error(error.response?.data?.error || 'Failed to unblock user');
    },
  });

  // Send friend request
  const sendFriendRequest = useCallback(
    async (username: string, requestText?: string) => {
      sendRequestMutation.mutate({ username, requestText });
    },
    [sendRequestMutation]
  );

  // Accept friend request
  const acceptFriendRequest = useCallback(
    async (requestId: string) => {
      acceptRequestMutation.mutate(requestId);
    },
    [acceptRequestMutation]
  );

  // Reject friend request
  const rejectFriendRequest = useCallback(
    async (requestId: string) => {
      rejectRequestMutation.mutate(requestId);
    },
    [rejectRequestMutation]
  );

  // Remove friend
  const removeFriend = useCallback(
    async (friendId: string) => {
      if (confirm('Are you sure you want to remove this friend?')) {
        removeFriendMutation.mutate(friendId);
      }
    },
    [removeFriendMutation]
  );

  // Block user
  const blockUser = useCallback(
    async (userId: string) => {
      if (confirm('Are you sure you want to block this user?')) {
        blockUserMutation.mutate(userId);
      }
    },
    [blockUserMutation]
  );

  // Unblock user
  const unblockUser = useCallback(
    async (userId: string) => {
      unblockUserMutation.mutate(userId);
    },
    [unblockUserMutation]
  );

  // Refresh friends list
  const refreshFriends = useCallback(() => {
    refetchFriends();
    refetchRequests();
  }, [refetchFriends, refetchRequests]);

  // Get online friends
  const onlineFriends = friends.filter(
    (friend) => friend.status === 'ONLINE' || friend.status === 'AFK'
  );

  // Get offline friends
  const offlineFriends = friends.filter((friend) => friend.status === 'OFFLINE');

  return {
    // Data
    friends,
    onlineFriends,
    offlineFriends,
    incomingRequests: (pendingRequestsData?.requests || []).filter(
      (r: FriendRequest) => r.direction === 'incoming'
    ),
    outgoingRequests: (pendingRequestsData?.requests || []).filter(
      (r: FriendRequest) => r.direction === 'outgoing'
    ),

    // Loading states
    isLoadingFriends,
    isLoadingRequests,
    isSending: sendRequestMutation.isPending,
    isAccepting: acceptRequestMutation.isPending,
    isRejecting: rejectRequestMutation.isPending,
    isRemoving: removeFriendMutation.isPending,
    isBlocking: blockUserMutation.isPending,

    // Errors
    error: friendsError || requestsError,

    // Actions
    sendFriendRequest,
    acceptFriendRequest,
    rejectFriendRequest,
    removeFriend,
    blockUser,
    unblockUser,
    refreshFriends,

    // Modal state
    showAddModal,
    setShowAddModal,
    searchQuery,
    setSearchQuery,
  };
};
