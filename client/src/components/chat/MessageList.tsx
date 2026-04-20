import React, { useRef, useCallback, useMemo } from 'react';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import { format, isToday, isYesterday } from 'date-fns';
import { MessageBubble } from './MessageBubble';
import { useMessages } from '../../hooks/useMessages';
import { useSupabaseAuthStore } from '../../store/supabaseAuthStore';
import { Message } from '../../types';

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export interface MessageListProps {
  roomId: string;
  className?: string;
}

export const MessageList: React.FC<MessageListProps> = ({ roomId, className }) => {
  const { user } = useSupabaseAuthStore();
  const {
    messages,
    isLoading,
    isFetchingNextPage,
    hasMoreMessages,
    lastMessageRef,
    setReply,
    setEdit,
    deleteMessage,
    replyingTo,
    editingTo,
  } = useMessages(roomId);

  const scrollContainerRef = useRef<HTMLDivElement>(null);

  // Group messages by date - chronological order (oldest at top, newest at bottom)
  const groupedMessages = useMemo(() => {
    const groups: { date: string; label: string; messages: Message[] }[] = [];
    let currentGroup: { date: string; label: string; messages: Message[] } | null = null;

    // Already chronologically sorted from API (oldest first)
    messages.forEach((message) => {
      const messageDate = new Date(message.createdAt);
      const dateKey = format(messageDate, 'yyyy-MM-dd');
      let label: string;

      if (isToday(messageDate)) {
        label = 'Today';
      } else if (isYesterday(messageDate)) {
        label = 'Yesterday';
      } else {
        label = format(messageDate, 'MMMM d, yyyy');
      }

      if (!currentGroup || currentGroup.date !== dateKey) {
        currentGroup = { date: dateKey, label, messages: [] };
        groups.push(currentGroup);
      }

      currentGroup.messages.push(message);
    });

    return groups;
  }, [messages]);

  // Callback for infinite scroll
  const observerCallback = useCallback(
    (node: HTMLDivElement | null) => {
      if (node) {
        lastMessageRef(node);
      }
    },
    [lastMessageRef]
  );

  if (isLoading) {
    return (
      <div className="flex-1 flex items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary-600" />
      </div>
    );
  }

  return (
    <div
      ref={scrollContainerRef}
      className={cn(
        'flex-1 overflow-y-auto p-4 space-y-4 scrollbar-thin',
        className
      )}
      role="log"
      aria-live="polite"
      aria-label="Chat messages"
    >
      {/* Load more indicator - at top since we're bottom-to-top */}
      {hasMoreMessages && (
        <div className="flex justify-center py-2">
          {isFetchingNextPage ? (
            <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-primary-600" aria-label="Loading more messages" />
          ) : (
            <div ref={observerCallback} className="h-4" aria-hidden="true" />
          )}
        </div>
      )}

      {/* Empty state */}
      {messages.length === 0 && (
        <div className="flex flex-col items-center justify-center h-full text-gray-500">
          <p className="text-lg mb-2">No messages yet</p>
          <p className="text-sm">Be the first to send a message!</p>
        </div>
      )}

      {/* Messages grouped by date - chronological order */}
      {groupedMessages.map((group) => (
        <div key={group.date} className="space-y-2">
          {/* Date divider with proper semantics */}
          <div className="flex items-center justify-center py-4" role="separator" aria-label={`Messages from ${group.label}`}>
            <time className="px-4 py-1 text-xs font-medium text-gray-500 bg-gray-100 rounded-full">
              {group.label}
            </time>
          </div>

          {/* Messages in this group */}
          {group.messages.map((message) => (
            <article
              key={message.id}
              className="group"
              aria-label={`Message from ${message.sender.displayName || message.sender.username}${message.isDeleted ? ' - deleted' : ''}`}
            >
              <MessageBubble
                message={message}
                isOwn={message.senderId === user?.id}
                onReply={() => setReply(message)}
                onEdit={() => setEdit(message)}
                onDelete={() => deleteMessage(message.id)}
              />
            </article>
          ))}
        </div>
      ))}
    </div>
  );
};

export default MessageList;
