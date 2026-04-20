import { useCallback, useRef, useState, useEffect } from 'react';
import { useInfiniteQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useChatStore } from '../store/chatStore';
import { messagesApi } from '../services/api';
import { Message } from '../types';
import { useSocket } from './useSocket';
import toast from 'react-hot-toast';

const MESSAGES_PER_PAGE = 50;

interface MessagesResponse {
  messages: Message[];
  nextCursor: string | null;
}

export const useMessages = (roomId: string | null) => {
  const {
    setMessages,
    addMessage,
    updateMessage,
    deleteMessage,
    hasMoreMessages,
    setHasMoreMessages,
    setLoadingMessages,
    setReplyingTo,
    setEditingMessage,
    replyingTo,
    editingMessage,
    messages,
  } = useChatStore();

  const queryClient = useQueryClient();
  const observerRef = useRef<IntersectionObserver | null>(null);
  const loadMoreRef = useRef<HTMLDivElement | null>(null);
  const [isSending, setIsSending] = useState(false);

  // Fetch messages with infinite scroll
  const {
    data,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
    isLoading,
    error,
  } = useInfiniteQuery({
    queryKey: ['messages', roomId],
    queryFn: async ({ pageParam }): Promise<MessagesResponse> => {
      if (!roomId) {
        return { messages: [], nextCursor: null };
      }
      const response = await messagesApi.getMessages(roomId, pageParam as string | undefined, MESSAGES_PER_PAGE);
      return response.data;
    },
    getNextPageParam: (lastPage) => lastPage.nextCursor,
    initialPageParam: undefined as string | undefined,
    enabled: !!roomId,
    staleTime: 5 * 60 * 1000, // 5 minutes
  });

  // Set up intersection observer for infinite scroll
  const lastMessageRef = useCallback(
    (node: HTMLDivElement | null) => {
      if (isFetchingNextPage) return;
      if (observerRef.current) observerRef.current.disconnect();

      observerRef.current = new IntersectionObserver((entries) => {
        if (entries[0].isIntersecting && hasNextPage) {
          fetchNextPage();
        }
      });

      if (node) observerRef.current.observe(node);
      loadMoreRef.current = node;
    },
    [isFetchingNextPage, hasNextPage, fetchNextPage]
  );

  // Send message with file attachments
  const sendMessageWithFilesMutation = useMutation({
    mutationFn: async ({ content, replyToId, fileIds }: { content: string; replyToId?: string; fileIds?: string[] }) => {
      if (!roomId) throw new Error('No room selected');
      const response = await messagesApi.sendMessage(roomId, content, replyToId, fileIds);
      return response.data;
    },
    onSuccess: (_data) => {
      // Add message to store immediately
      if (_data.message) {
        addMessage(_data.message);
      }
      setReplyingTo(null);
      setIsSending(false);
      // Invalidate to ensure consistency
      queryClient.invalidateQueries({ queryKey: ['messages', roomId], refetchType: 'all' });
    },
    onError: (error: any) => {
      toast.error(error.response?.data?.error || 'Failed to send message');
      setIsSending(false);
    },
  });

  // Send message mutation (for backward compatibility)
  const sendMessageMutation = useMutation({
    mutationFn: async ({ content, replyToId }: { content: string; replyToId?: string }) => {
      if (!roomId) throw new Error('No room selected');
      const response = await messagesApi.sendMessage(roomId, content, replyToId);
      return response.data;
    },
    onSuccess: (_data) => {
      // Add message to store immediately (socket will also add it, but this ensures immediate feedback)
      if (_data.message) {
        addMessage(_data.message);
      }
      setReplyingTo(null);
      setIsSending(false);
      // Invalidate to ensure consistency
      queryClient.invalidateQueries({ queryKey: ['messages', roomId], refetchType: 'all' });
    },
    onError: (error: any) => {
      toast.error(error.response?.data?.error || 'Failed to send message');
      setIsSending(false);
    },
  });

  // Edit message mutation
  const editMessageMutation = useMutation({
    mutationFn: async ({ messageId, content }: { messageId: string; content: string }) => {
      const response = await messagesApi.editMessage(messageId, content);
      return response.data;
    },
    onSuccess: (_data) => {
      // Update Zustand store immediately for instant UI feedback
      if (_data.message) {
        const existingMessage = messages.find(m => m.id === _data.message.id);
        if (existingMessage) {
          // Merge: keep existing fields, override with updates
          const mergedMessage = { ...existingMessage, ..._data.message };
          updateMessage(_data.message.id, mergedMessage);
        } else {
          // If message not in current view, just apply the update
          updateMessage(_data.message.id, _data.message);
        }
      }
      setEditingMessage(null);
      toast.success('Message updated');
      // Invalidate query to ensure consistency in the background
      queryClient.invalidateQueries({ queryKey: ['messages', roomId], refetchType: 'all' });
    },
    onError: (error: any) => {
      toast.error(error.response?.data?.error || 'Failed to edit message');
    },
  });

  // Delete message mutation
  const deleteMessageMutation = useMutation({
    mutationFn: async (messageId: string) => {
      await messagesApi.deleteMessage(messageId);
      return messageId;
    },
    onSuccess: (messageId) => {
      deleteMessage(messageId);
      toast.success('Message deleted');
      // Invalidate query to ensure consistency
      queryClient.invalidateQueries({ queryKey: ['messages', roomId], refetchType: 'all' });
    },
    onError: (error: any) => {
      toast.error(error.response?.data?.error || 'Failed to delete message');
    },
  });

  // Send message with optional file attachments
  const sendMessage = useCallback(
    async (content: string, fileIds?: string[]) => {
      if (!roomId) return;
      const hasContent = content?.trim().length > 0;
      const hasFiles = fileIds && fileIds.length > 0;
      if (!hasContent && !hasFiles) return;
      setIsSending(true);
      if (hasFiles) {
        sendMessageWithFilesMutation.mutate({
          content: content.trim(),
          replyToId: replyingTo?.id,
          fileIds,
        });
      } else {
        sendMessageMutation.mutate({
          content: content.trim(),
          replyToId: replyingTo?.id,
        });
      }
    },
    [roomId, replyingTo, sendMessageMutation, sendMessageWithFilesMutation]
  );

  // Send message with files (explicit API) - allows sending just files without text
  const sendMessageWithFiles = useCallback(
    async (content: string, fileIds: string[]) => {
      if (!roomId) return;
      const hasContent = content?.trim().length > 0;
      const hasFiles = fileIds.length > 0;
      if (!hasContent && !hasFiles) return;
      setIsSending(true);
      sendMessageWithFilesMutation.mutate({
        content: content.trim(),
        replyToId: replyingTo?.id,
        fileIds,
      });
    },
    [roomId, replyingTo, sendMessageWithFilesMutation]
  );

  // Edit message
  const editMessage = useCallback(
    async (messageId: string, content: string) => {
      if (!content.trim()) return;
      editMessageMutation.mutate({ messageId, content: content.trim() });
    },
    [editMessageMutation]
  );

  // Delete message
  const removeMessage = useCallback(
    async (messageId: string) => {
      deleteMessageMutation.mutate(messageId);
    },
    [deleteMessageMutation]
  );

  // Set reply target
  const setReply = useCallback(
    (message: Message | null) => {
      setReplyingTo(message);
      if (message) {
        setEditingMessage(null);
      }
    },
    [setReplyingTo, setEditingMessage]
  );

  // Set edit target
  const setEdit = useCallback(
    (message: Message | null) => {
      setEditingMessage(message);
      if (message) {
        setReplyingTo(null);
      }
    },
    [setEditingMessage, setReplyingTo]
  );

  // Cancel reply/edit
  const cancelAction = useCallback(() => {
    setReplyingTo(null);
    setEditingMessage(null);
  }, [setReplyingTo, setEditingMessage]);

  // Flatten messages from infinite query
  const apiMessages = data?.pages.flatMap((page) => page.messages) ?? [];

  // Merge API messages with socket messages (real-time updates)
  // Create a map to deduplicate by message ID
  const mergedMessagesMap = new Map<string, Message>();

  // Add API messages first (chronological order from oldest to newest)
  apiMessages.forEach((msg) => mergedMessagesMap.set(msg.id, msg));

  // Add/override with socket messages (real-time updates)
  messages.forEach((msg) => mergedMessagesMap.set(msg.id, msg));

  // Convert back to array and sort by createdAt to maintain chronological order
  const mergedMessages = Array.from(mergedMessagesMap.values()).sort(
    (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
  );

  return {
    messages: mergedMessages,
    isLoading,
    isFetchingNextPage,
    hasMoreMessages: hasNextPage ?? false,
    lastMessageRef,
    sendMessage,
    editMessage,
    deleteMessage: removeMessage,
    setReply,
    setEdit,
    cancelAction,
    isSending,
    isEditing: editMessageMutation.isPending,
    isDeleting: deleteMessageMutation.isPending,
    replyingTo,
    editingTo: editingMessage,
    error,
    // File attachment helper
    attachedFiles: [] as { id: string; name: string }[],
  };
};
