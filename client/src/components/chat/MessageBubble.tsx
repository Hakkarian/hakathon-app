import React from 'react';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import { format, isSameDay } from 'date-fns';
import { CornerUpLeft, Pencil, Trash2, FileText, Image as ImageIcon, Download } from 'lucide-react';
import { Avatar } from '../common/Avatar';
import { Message } from '../../types';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000';

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export interface MessageBubbleProps {
  message: Message;
  isOwn: boolean;
  onReply?: () => void;
  onEdit?: () => void;
  onDelete?: () => void;
  onFileDownload?: (fileId: string) => void;
}

const formatTime = (date: string) => {
  return format(new Date(date), 'h:mm a');
};

const formatFullDate = (date: string) => {
  return format(new Date(date), 'MMM d, yyyy h:mm a');
};

const formatFileSize = (bytes: number): string => {
  if (bytes === 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${parseFloat((bytes / k ** i).toFixed(1))} ${sizes[i]}`;
};

const isImageFile = (mimeType?: string) => {
  return mimeType?.toLowerCase().startsWith('image/') ?? false;
};

const getFileIcon = (mimeType?: string) => {
  if (isImageFile(mimeType)) return <ImageIcon className="w-5 h-5" aria-hidden="true" />;
  return <FileText className="w-5 h-5" aria-hidden="true" />;
};

export const MessageBubble: React.FC<MessageBubbleProps> = ({
  message,
  isOwn,
  onReply,
  onEdit,
  onDelete,
  onFileDownload: _onFileDownload,
}) => {
  const showActions = !message.isDeleted && (onReply || onEdit || onDelete);
  const hasBeenEdited = message.editedAt && message.editedAt !== message.createdAt;

  return (
    <div
      className={cn(
        'flex gap-3 mb-4 group',
        isOwn ? 'flex-row-reverse' : 'flex-row'
      )}
    >
      {/* Avatar */}
      <div className="flex-shrink-0">
        <Avatar
          src={message.sender.avatarUrl}
          alt={`${message.sender.displayName || message.sender.username}'s avatar`}
          size="md"
          fallbackText={message.sender.displayName || message.sender.username}
        />
      </div>

      {/* Message content */}
      <div
        className={cn(
          'flex flex-col max-w-[70%]',
          isOwn ? 'items-end' : 'items-start'
        )}
      >
        {/* Sender name and time */}
        <div className="flex items-center gap-2 mb-1">
          <span className="text-sm font-medium text-gray-900">
            {message.sender.displayName || message.sender.username}
          </span>
          <time
            dateTime={message.createdAt}
            className="text-xs text-gray-400"
            title={formatFullDate(message.createdAt)}
          >
            {formatTime(message.createdAt)}
          </time>
        </div>

        {/* Reply reference */}
        {message.replyTo && !message.isDeleted && (
          <div
            className={cn(
              'mb-1 px-3 py-2 rounded-lg text-sm max-w-full',
              isOwn
                ? 'bg-primary-700/50 text-white/90'
                : 'bg-gray-300 text-gray-700'
            )}
          >
            <p className="font-medium text-xs opacity-75 mb-0.5">
              {message.replyTo.sender.displayName || message.replyTo.sender.username}
            </p>
            <p className="truncate">{message.replyTo.content}</p>
          </div>
        )}

        {/* Message bubble */}
        <div
          className={cn(
            'message-bubble relative',
            isOwn ? 'message-own' : 'message-other',
            message.isDeleted && 'bg-gray-100 text-gray-500 italic'
          )}
        >
          {message.isDeleted ? (
            <p className="text-sm">This message was deleted</p>
          ) : (
            <>
              {/* Message content */}
              {message.content?.trim() && (
                <p className="text-sm whitespace-pre-wrap">{message.content}</p>
              )}
              {/* Edited indicator */}
              {hasBeenEdited && (
                <span className="text-xs opacity-75 ml-2">(edited)</span>
              )}
              {/* File attachments */}
              {message.files && message.files.length > 0 && (
                <div className="mt-2 space-y-2">
                  {message.files.map((file) => {
                    const fileUrl = file.url.startsWith('http') ? file.url : `${API_URL}${file.url}`;
                    const isImg = isImageFile(file.mimeType || file.filename);

                    return (
                      <div key={file.id}>
                        {isImg ? (
                          <a
                            href={fileUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="block group/image cursor-zoom-in"
                            aria-label={`Open image ${file.originalName}`}
                            tabIndex={0}
                            title="Click to view full image"
                          >
                            <img
                              src={fileUrl}
                              alt={file.originalName}
                              className="max-w-xs max-h-64 rounded-lg object-cover hover:opacity-90 transition-opacity"
                              loading="lazy"
                              onError={(_e) => {
                                console.error('Image failed to load:', fileUrl);
                              }}
                            />
                          </a>
                        ) : (
                          <a
                            href={fileUrl}
                            download={file.originalName}
                            className="flex items-center gap-2 p-2 bg-white/50 rounded-lg hover:bg-white/70 transition-colors group/file cursor-pointer"
                            aria-label={`Download file ${file.originalName} (${formatFileSize(file.size)})`}
                            title="Click to download"
                          >
                            <div className="p-2 bg-gray-200 rounded" aria-hidden="true">
                              {getFileIcon(file.mimeType)}
                            </div>
                            <div className="flex-1 min-w-0">
                              <p className="text-sm font-medium text-gray-900 truncate group-hover/file:text-primary-600">
                                {file.originalName}
                              </p>
                              <p className="text-xs text-gray-500">{formatFileSize(file.size)}</p>
                            </div>
                            <div className="p-2 text-gray-400 group-hover/file:text-primary-500 transition-colors" aria-hidden="true">
                              <Download className="w-5 h-5" />
                            </div>
                          </a>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </>
          )}
        </div>

        {/* Actions - visible on hover or focus */}
        {showActions && (
          <div className="flex items-center gap-1 mt-1 opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 transition-opacity">
            {onReply && (
              <button
                onClick={onReply}
                className="p-1.5 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded transition-colors focus:outline-none focus:ring-2 focus:ring-primary-500 focus:text-primary-600"
                title="Reply"
                aria-label={`Reply to ${message.sender.displayName || message.sender.username}`}
              >
                <CornerUpLeft className="w-4 h-4" aria-hidden="true" />
              </button>
            )}
            {onEdit && (
              <button
                onClick={onEdit}
                className="p-1.5 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded transition-colors focus:outline-none focus:ring-2 focus:ring-primary-500 focus:text-primary-600"
                title="Edit"
                aria-label="Edit message"
              >
                <Pencil className="w-4 h-4" aria-hidden="true" />
              </button>
            )}
            {onDelete && (
              <button
                onClick={onDelete}
                className="p-1.5 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded transition-colors focus:outline-none focus:ring-2 focus:ring-red-500 focus:text-red-600"
                title="Delete"
                aria-label="Delete message"
              >
                <Trash2 className="w-4 h-4" aria-hidden="true" />
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

export default MessageBubble;
