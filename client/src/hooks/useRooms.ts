import { useCallback, useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { roomsApi } from '../services/api';
import { useChatStore } from '../store/chatStore';
import { useSocket } from './useSocket';
import { Room } from '../types';
import toast from 'react-hot-toast';

export const useRooms = () => {
  const queryClient = useQueryClient();
  const { setRooms, rooms, currentRoom, setCurrentRoom, addRoom, updateRoom, removeRoom } = useChatStore();
  const { joinRoom: socketJoinRoom, leaveRoom: socketLeaveRoom } = useSocket();
  const [isCreating, setIsCreating] = useState(false);
  const [showCreateModal, setShowCreateModal] = useState(false);

  // Fetch my rooms
  const {
    data: myRoomsData,
    isLoading: isLoadingMyRooms,
    error: myRoomsError,
    refetch: refetchMyRooms,
  } = useQuery({
    queryKey: ['rooms', 'my'],
    queryFn: async () => {
      const response = await roomsApi.getMyRooms();
      setRooms(response.data.rooms);
      return response.data;
    },
    staleTime: 5 * 60 * 1000, // 5 minutes
  });

  // Fetch public rooms
  const {
    data: publicRoomsData,
    isLoading: isLoadingPublicRooms,
    error: publicRoomsError,
    refetch: refetchPublicRooms,
  } = useQuery({
    queryKey: ['rooms', 'public'],
    queryFn: async () => {
      const response = await roomsApi.getPublicRooms();
      return response.data;
    },
    staleTime: 5 * 60 * 1000, // 5 minutes
  });

  // Get room details
  const {
    data: roomDetails,
    isLoading: isLoadingDetails,
  } = useQuery({
    queryKey: ['rooms', currentRoom?.id],
    queryFn: async () => {
      if (!currentRoom?.id) return null;
      const response = await roomsApi.getRoomById(currentRoom.id);
      return response.data;
    },
    enabled: !!currentRoom?.id,
  });

  // Create room mutation
  const createRoomMutation = useMutation({
    mutationFn: async (data: { name: string; description?: string; isPrivate?: boolean }) => {
      const response = await roomsApi.createRoom(data);
      return response.data;
    },
    onSuccess: (data) => {
      const room = data.room;
      // Ensure the room is properly formed with membership info
      const roomWithMembership = {
        ...room,
        isMember: true,
        role: 'OWNER',
      };
      addRoom(roomWithMembership);
      toast.success('Room created successfully');
      setShowCreateModal(false);
      setIsCreating(false);
      queryClient.invalidateQueries({ queryKey: ['rooms', 'my'] });
      queryClient.invalidateQueries({ queryKey: ['rooms', 'public'] });
      // Auto-select the newly created room (user is owner, so auto-join socket)
      setCurrentRoom(roomWithMembership);
      socketJoinRoom(roomWithMembership.id);
    },
    onError: (error: any) => {
      toast.error(error.response?.data?.error || 'Failed to create room');
      setIsCreating(false);
    },
  });

  // Join room mutation
  const joinRoomMutation = useMutation({
    mutationFn: async (roomId: string) => {
      const response = await roomsApi.joinRoom(roomId);
      return response.data;
    },
    onSuccess: (_data, _roomId) => {
      toast.success('Joined room successfully');
      queryClient.invalidateQueries({ queryKey: ['rooms', 'my'] });
      queryClient.invalidateQueries({ queryKey: ['rooms', 'public'] });
      // Refresh room data to get membership info
      refetchMyRooms();
    },
    onError: (error: any) => {
      // 409 Conflict = already a member, treat as success
      if (error.response?.status === 409) {
        toast.success('Already a member');
        queryClient.invalidateQueries({ queryKey: ['rooms', 'my'] });
        refetchMyRooms();
        return;
      }
      toast.error(error.response?.data?.error || 'Failed to join room');
    },
  });

  // Leave room mutation
  const leaveRoomMutation = useMutation({
    mutationFn: async (roomId: string) => {
      await roomsApi.leaveRoom(roomId);
      return roomId;
    },
    onSuccess: (roomId) => {
      toast.success('Left room');
      if (currentRoom?.id === roomId) {
        setCurrentRoom(null);
      }
      queryClient.invalidateQueries({ queryKey: ['rooms', 'my'] });
    },
    onError: (error: any) => {
      toast.error(error.response?.data?.error || 'Failed to leave room');
    },
  });

  // Delete room mutation
  const deleteRoomMutation = useMutation({
    mutationFn: async (roomId: string) => {
      await roomsApi.deleteRoom(roomId);
      return roomId;
    },
    onSuccess: (roomId) => {
      removeRoom(roomId);
      toast.success('Room deleted');
      queryClient.invalidateQueries({ queryKey: ['rooms', 'my'] });
    },
    onError: (error: any) => {
      toast.error(error.response?.data?.error || 'Failed to delete room');
    },
  });

  // Create room
  const createRoom = useCallback(
    async (data: { name: string; description?: string; isPrivate?: boolean }) => {
      setIsCreating(true);
      try {
        return await createRoomMutation.mutateAsync(data);
      } finally {
        // setIsCreating will be set to false by mutation onSuccess/onError
      }
    },
    [createRoomMutation]
  );

  // Join room
  const joinRoom = useCallback(
    async (roomId: string) => {
      joinRoomMutation.mutate(roomId);
    },
    [joinRoomMutation]
  );

  // Leave room
  const leaveRoom = useCallback(
    async (roomId: string) => {
      leaveRoomMutation.mutate(roomId);
    },
    [leaveRoomMutation]
  );

  // Delete room
  const deleteRoom = useCallback(
    async (roomId: string) => {
      deleteRoomMutation.mutate(roomId);
    },
    [deleteRoomMutation]
  );

  // Select room
  const selectRoom = useCallback(
    (room: Room | null) => {
      // Only allow selecting rooms where user is a member
      if (room && !room.isMember) {
        toast.error('You must join this room first');
        return;
      }
      // Leave previous room socket
      if (currentRoom?.id) {
        socketLeaveRoom(currentRoom.id);
      }
      // Join new room socket
      if (room?.id) {
        socketJoinRoom(room.id);
      }
      setCurrentRoom(room);
    },
    [setCurrentRoom, currentRoom, socketJoinRoom, socketLeaveRoom]
  );

  // Refresh rooms
  const refreshRooms = useCallback(() => {
    refetchMyRooms();
    refetchPublicRooms();
  }, [refetchMyRooms, refetchPublicRooms]);

  return {
    // Data
    rooms,
    myRooms: rooms,
    publicRooms: publicRoomsData?.rooms ?? [],
    currentRoom,
    roomDetails,

    // Loading states
    isLoading: isLoadingMyRooms,
    isLoadingPublic: isLoadingPublicRooms,
    isLoadingDetails,
    isCreating,
    isJoining: joinRoomMutation.isPending,
    isLeaving: leaveRoomMutation.isPending,
    isDeleting: deleteRoomMutation.isPending,

    // Errors
    error: myRoomsError || publicRoomsError,

    // Actions
    createRoom,
    joinRoom,
    leaveRoom,
    deleteRoom,
    selectRoom,
    refreshRooms,

    // Modal
    showCreateModal,
    setShowCreateModal,
  };
};
