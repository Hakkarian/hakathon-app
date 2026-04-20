import React, { useState, useRef, useCallback, useEffect } from 'react';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import { Send, X, Smile, Paperclip, Reply, Edit2, File as FileIcon, XCircle } from 'lucide-react';
import { Button } from '../common/Button';
import { useMessages } from '../../hooks/useMessages';
import { useChatStore } from '../../store/chatStore';
import { UploadFile } from '../../types';
import { FileUpload } from './FileUpload';

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export interface MessageInputProps {
  roomId: string;
}

export const MessageInput: React.FC<MessageInputProps> = ({ roomId }) => {
  const [content, setContent] = useState('');
  const [showEmoji, setShowEmoji] = useState(false);
  const [showFileUpload, setShowFileUpload] = useState(false);
  const [attachedFiles, setAttachedFiles] = useState<UploadFile[]>([]);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const emojiPickerRef = useRef<HTMLDivElement>(null);
  const fileUploadRef = useRef<HTMLDivElement>(null);
  const typingTimeoutRef = useRef<ReturnType<typeof setTimeout>>();
  const { sendMessage, isSending, cancelAction, editMessage } = useMessages(roomId);
  const { replyingTo, editingMessage, setReplyingTo, setEditingMessage } = useChatStore();
  const lastTypingTime = useRef<number>(0);

  // Auto-resize textarea
  useEffect(() => {
    const textarea = textareaRef.current;
    if (textarea) {
      textarea.style.height = 'auto';
      textarea.style.height = `${Math.min(textarea.scrollHeight, 200)}px`;
    }
  }, [content]);

  // Focus textarea when reply or edit state changes
  useEffect(() => {
    if (replyingTo || editingMessage) {
      textareaRef.current?.focus();
    }
  }, [replyingTo, editingMessage]);

  // Set initial content when editing
  useEffect(() => {
    if (editingMessage) {
      setContent(editingMessage.content);
      // Note: editing messages does not currently support file attachments
      setAttachedFiles([]);
    }
  }, [editingMessage]);

  // Close emoji/file picker when clicking outside
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (emojiPickerRef.current && !emojiPickerRef.current.contains(e.target as Node)) {
        setShowEmoji(false);
      }
      if (fileUploadRef.current && !fileUploadRef.current.contains(e.target as Node)) {
        // Don't auto-close file upload - it has its own close button
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleSubmit = async (e?: React.FormEvent) => {
    e?.preventDefault();

    const trimmedContent = content.trim();
    if (!trimmedContent && attachedFiles.length === 0 && !editingMessage) return;

    if (editingMessage) {
      // Edit existing message
      await editMessage(editingMessage.id, trimmedContent);
    } else {
      // Send new message with optional file attachments
      await sendMessage(trimmedContent, attachedFiles.map(f => f.id));
    }

    // Reset state
    setContent('');
    setAttachedFiles([]);
    setShowFileUpload(false);
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    // Enter to send, Shift+Enter for new line
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      // Only send if we have content or files
      const trimmedContent = content.trim();
      if (trimmedContent || attachedFiles.length > 0 || editingMessage) {
        handleSubmit();
      }
    }
  };

  const handleCancel = () => {
    cancelAction();
    setContent('');
    setAttachedFiles([]);
    setShowFileUpload(false);
  };

  const handleFileUploadComplete = (file: UploadFile) => {
    setAttachedFiles(prev => [...prev, file]);
    setShowFileUpload(false);
    textareaRef.current?.focus();
  };

  const removeAttachedFile = (fileId: string) => {
    setAttachedFiles(prev => prev.filter(f => f.id !== fileId));
  };

  // Common emojis
  const emojis = ['😀', '😂', '😍', '🥰', '😢', '😡', '👍', '👎', '❤️', '🔥', '✨', '🎉', '👏', '🤔', '😊', '😉'];

  const handleEmojiClick = (emoji: string) => {
    setContent((prev) => prev + emoji);
    setShowEmoji(false);
    textareaRef.current?.focus();
  };

  // Determine if send button should be enabled - allow sending just files without text
  const canSend = content.trim().length > 0 || attachedFiles.length > 0 || editingMessage;

  return (
    <div className="border-t border-gray-200 bg-white">
      {/* Reply/Edit indicator */}
      {(replyingTo || editingMessage) && (
        <div className="px-4 py-2 bg-gray-50 border-b border-gray-100 flex items-center justify-between">
          <div className="flex items-center gap-2">
            {replyingTo && <Reply className="w-4 h-4 text-primary-600" aria-hidden="true" />}
            {editingMessage && <Edit2 className="w-4 h-4 text-primary-600" aria-hidden="true" />}
            <div className="flex-1">
              <p className="text-sm font-medium text-gray-700">
                {replyingTo ? 'Replying to' : 'Editing message'}
              </p>
              <p className="text-xs text-gray-500 truncate max-w-md">
                {replyingTo?.content || editingMessage?.content}
              </p>
            </div>
          </div>
          <button
            onClick={handleCancel}
            className="p-1 text-gray-400 hover:text-gray-600 rounded focus:outline-none focus:ring-2 focus:ring-primary-500"
            aria-label={replyingTo ? 'Cancel reply' : 'Cancel edit'}
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      )}

      {/* File upload area */}
      {showFileUpload && (
        <div ref={fileUploadRef} className="px-4 py-2 bg-gray-50 border-b border-gray-100">
          <FileUpload
            roomId={roomId}
            onClose={() => setShowFileUpload(false)}
            onUploadComplete={handleFileUploadComplete}
          />
        </div>
      )}

      {/* Emoji picker - accessible with keyboard navigation */}
      {showEmoji && (
        <div ref={emojiPickerRef} className="px-4 py-2 bg-gray-50 border-b border-gray-100">
          <div
            role="listbox"
            aria-label="Choose an emoji"
            className="flex flex-wrap gap-2"
          >
            {emojis.map((emoji) => (
              <button
                key={emoji}
                onClick={() => handleEmojiClick(emoji)}
                className="text-2xl p-1 hover:bg-gray-200 rounded transition-colors focus:outline-none focus:ring-2 focus:ring-primary-500"
                role="option"
                aria-label={`Insert emoji ${emoji}`}
                tabIndex={0}
              >
                {emoji}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Attached files preview */}
      {attachedFiles.length > 0 && !editingMessage && (
        <div className="px-4 py-2 bg-gray-50 border-b border-gray-100">
          <div className="flex flex-wrap gap-2">
            {attachedFiles.map((file) => (
              <div
                key={file.id}
                className="flex items-center gap-2 px-3 py-1.5 bg-white border border-gray-200 rounded-full"
              >
                <FileIcon className="w-4 h-4 text-gray-500" aria-hidden="true" />
                <span className="text-sm text-gray-700 truncate max-w-[150px]">
                  {file.originalName}
                </span>
                <button
                  onClick={() => removeAttachedFile(file.id)}
                  className="p-0.5 text-gray-400 hover:text-red-600 rounded-full focus:outline-none focus:ring-2 focus:ring-red-500"
                  aria-label={`Remove file ${file.originalName}`}
                >
                  <XCircle className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Input area */}
      <form onSubmit={handleSubmit} className="p-4">
        <div className="flex items-end gap-2">
          {/* File button */}
          {!editingMessage && (
            <button
              type="button"
              onClick={() => setShowFileUpload(!showFileUpload)}
              className={cn(
                'p-2 rounded-lg transition-colors focus:outline-none focus:ring-2 focus:ring-primary-500',
                showFileUpload
                  ? 'text-primary-600 bg-primary-50'
                  : 'text-gray-400 hover:text-gray-600 hover:bg-gray-100'
              )}
              title="Attach file"
              aria-label="Attach file"
              aria-pressed={showFileUpload}
            >
              <Paperclip className="w-5 h-5" aria-hidden="true" />
            </button>
          )}

          {/* Emoji button */}
          <button
            type="button"
            onClick={() => setShowEmoji(!showEmoji)}
            className={cn(
              'p-2 rounded-lg transition-colors focus:outline-none focus:ring-2 focus:ring-primary-500',
              showEmoji
                ? 'text-primary-600 bg-primary-50'
                : 'text-gray-400 hover:text-gray-600 hover:bg-gray-100'
            )}
            title="Add emoji"
            aria-label="Add emoji"
            aria-pressed={showEmoji}
          >
            <Smile className="w-5 h-5" aria-hidden="true" />
          </button>

          {/* Textarea */}
          <div className="flex-1 relative">
            <textarea
              ref={textareaRef}
              value={content}
              onChange={(e) => setContent(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder={editingMessage ? 'Edit your message...' : 'Type a message...'}
              className="w-full px-4 py-2.5 bg-gray-100 border-0 rounded-lg resize-none focus:ring-2 focus:ring-primary-500 focus:bg-white min-h-[44px] max-h-[200px] scrollbar-thin"
              rows={1}
              disabled={isSending}
              aria-label={editingMessage ? 'Edit message' : 'Type a message'}
            />
          </div>

          {/* Send button */}
          <Button
            type="submit"
            variant="primary"
            size="md"
            isLoading={isSending}
            disabled={!canSend || isSending}
            className="flex-shrink-0"
            aria-label={editingMessage ? 'Save edited message' : 'Send message'}
          >
            <Send className="w-5 h-5" aria-hidden="true" />
          </Button>
        </div>
      </form>
    </div>
  );
};

export default MessageInput;
