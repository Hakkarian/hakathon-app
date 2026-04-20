import React from 'react';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export interface TypingIndicatorProps {
  usernames: string[];
  className?: string;
}

export const TypingIndicator: React.FC<TypingIndicatorProps> = ({
  usernames,
  className,
}) => {
  if (usernames.length === 0) {
    return null;
  }

  const getText = () => {
    if (usernames.length === 1) {
      return `${usernames[0]} is typing...`;
    }
    if (usernames.length === 2) {
      return `${usernames[0]} and ${usernames[1]} are typing...`;
    }
    if (usernames.length === 3) {
      return `${usernames[0]}, ${usernames[1]}, and ${usernames[2]} are typing...`;
    }
    return `${usernames[0]}, ${usernames[1]}, and ${usernames.length - 2} others are typing...`;
  };

  return (
    <div
      className={cn(
        'flex items-center gap-2 text-sm text-gray-500 px-4 py-2',
        className
      )}
    >
      {/* Animated dots */}
      <div className="flex gap-1">
        <span
          className="w-2 h-2 bg-gray-400 rounded-full animate-bounce"
          style={{ animationDelay: '0ms' }}
        />
        <span
          className="w-2 h-2 bg-gray-400 rounded-full animate-bounce"
          style={{ animationDelay: '150ms' }}
        />
        <span
          className="w-2 h-2 bg-gray-400 rounded-full animate-bounce"
          style={{ animationDelay: '300ms' }}
        />
      </div>
      <span className="text-gray-500">{getText()}</span>
    </div>
  );
};

export default TypingIndicator;
