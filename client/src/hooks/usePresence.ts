import { useEffect, useRef, useCallback } from 'react';
import { useSupabaseAuthStore } from '../store/supabaseAuthStore';
import { userApi } from '../services/api';

const PRESENCE_CHANNEL = 'chat-presence';
const AFK_TIMEOUT = 60000; // 1 minute
const VISIBILITY_CHECK_INTERVAL = 5000; // Check every 5 seconds

type PresenceStatus = 'ONLINE' | 'AFK' | 'OFFLINE';

interface PresenceMessage {
  type: 'TAB_ACTIVE' | 'TAB_INACTIVE' | 'TAB_CLOSED' | 'PING';
  timestamp: number;
  tabId: string;
}

export const usePresence = () => {
  const { isAuthenticated, user } = useSupabaseAuthStore();

  const updateStatus = async (status: PresenceStatus) => {
    await userApi.updateStatus(status);
  };
  const broadcastChannelRef = useRef<BroadcastChannel | null>(null);
  const tabIdRef = useRef<string>(`tab-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`);
  const isActiveRef = useRef<boolean>(true);
  const lastActivityRef = useRef<number>(Date.now());
  const afkTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const visibilityIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const knownTabsRef = useRef<Set<string>>(new Set());

  // Generate unique tab ID
  const tabId = tabIdRef.current;

  // Check if any tab is active
  const isAnyTabActive = useCallback((): boolean => {
    // This will be updated by BroadcastChannel messages
    // For simplicity, if this tab is active, return true
    return isActiveRef.current || knownTabsRef.current.size > 0;
  }, []);

  // Send presence message to other tabs
  const sendPresenceMessage = useCallback((type: PresenceMessage['type']) => {
    if (broadcastChannelRef.current) {
      const message: PresenceMessage = {
        type,
        timestamp: Date.now(),
        tabId,
      };
      broadcastChannelRef.current.postMessage(message);
    }
  }, [tabId]);

  // Update user status
  const updateUserStatus = useCallback(async (status: PresenceStatus) => {
    if (isAuthenticated && user) {
      try {
        await updateStatus(status);
      } catch (error) {
        console.error('Failed to update status:', error);
      }
    }
  }, [isAuthenticated, user, updateStatus]);

  // Handle user activity
  const handleActivity = useCallback(() => {
    lastActivityRef.current = Date.now();

    if (!isActiveRef.current) {
      isActiveRef.current = true;
      sendPresenceMessage('TAB_ACTIVE');
      updateUserStatus('ONLINE');
    }

    // Reset AFK timer
    if (afkTimeoutRef.current) {
      clearTimeout(afkTimeoutRef.current);
    }

    afkTimeoutRef.current = setTimeout(() => {
      if (isActiveRef.current) {
        isActiveRef.current = false;
        sendPresenceMessage('TAB_INACTIVE');
        updateUserStatus('AFK');
      }
    }, AFK_TIMEOUT);
  }, [sendPresenceMessage, updateUserStatus]);

  // Handle visibility change
  const handleVisibilityChange = useCallback(() => {
    if (document.hidden) {
      // Tab is now hidden
      isActiveRef.current = false;
      sendPresenceMessage('TAB_INACTIVE');
    } else {
      // Tab is now visible
      isActiveRef.current = true;
      lastActivityRef.current = Date.now();
      sendPresenceMessage('TAB_ACTIVE');
      updateUserStatus('ONLINE');
    }
  }, [sendPresenceMessage, updateUserStatus]);

  // Initialize BroadcastChannel and event listeners
  useEffect(() => {
    if (!isAuthenticated || !user) {
      return;
    }

    // Create BroadcastChannel for cross-tab communication
    try {
      broadcastChannelRef.current = new BroadcastChannel(PRESENCE_CHANNEL);
    } catch (error) {
      console.warn('BroadcastChannel not supported:', error);
      return;
    }

    // Listen for messages from other tabs
    broadcastChannelRef.current.onmessage = (event: MessageEvent<PresenceMessage>) => {
      const message = event.data;

      if (message.tabId === tabId) {
        return; // Ignore own messages
      }

      switch (message.type) {
        case 'TAB_ACTIVE':
          knownTabsRef.current.add(message.tabId);
          break;
        case 'TAB_INACTIVE':
          // Tab is idle but still open
          break;
        case 'TAB_CLOSED':
          knownTabsRef.current.delete(message.tabId);
          break;
        case 'PING':
          // Respond to ping with active status if we're active
          if (isActiveRef.current) {
            sendPresenceMessage('TAB_ACTIVE');
          }
          break;
      }
    };

    // Set up activity listeners
    const activityEvents = ['mousedown', 'keydown', 'touchstart', 'scroll', 'mousemove'];
    activityEvents.forEach((event) => {
      window.addEventListener(event, handleActivity, { passive: true });
    });

    // Set up visibility listener
    document.addEventListener('visibilitychange', handleVisibilityChange);

    // Set up beforeunload to notify other tabs
    const handleBeforeUnload = () => {
      sendPresenceMessage('TAB_CLOSED');
    };
    window.addEventListener('beforeunload', handleBeforeUnload);

    // Initial state - mark this tab as active
    isActiveRef.current = true;
    lastActivityRef.current = Date.now();
    sendPresenceMessage('TAB_ACTIVE');

    // Start AFK timer
    afkTimeoutRef.current = setTimeout(() => {
      isActiveRef.current = false;
      sendPresenceMessage('TAB_INACTIVE');
      updateUserStatus('AFK');
    }, AFK_TIMEOUT);

    // Periodic visibility check
    visibilityIntervalRef.current = setInterval(() => {
      // Send ping to discover other active tabs
      broadcastChannelRef.current?.postMessage({
        type: 'PING',
        timestamp: Date.now(),
        tabId,
      });

      // Check if any tab is active
      const hasActiveTabs = isActiveRef.current || knownTabsRef.current.size > 0;
      if (!hasActiveTabs && document.hidden) {
        // No tabs are active and this tab is hidden
        // This is a fallback to catch edge cases
      }
    }, VISIBILITY_CHECK_INTERVAL);

    // Cleanup
    return () => {
      activityEvents.forEach((event) => {
        window.removeEventListener(event, handleActivity);
      });
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('beforeunload', handleBeforeUnload);

      if (afkTimeoutRef.current) {
        clearTimeout(afkTimeoutRef.current);
      }
      if (visibilityIntervalRef.current) {
        clearInterval(visibilityIntervalRef.current);
      }

      sendPresenceMessage('TAB_CLOSED');
      broadcastChannelRef.current?.close();
      broadcastChannelRef.current = null;
    };
  }, [isAuthenticated, user, handleActivity, handleVisibilityChange, sendPresenceMessage, updateUserStatus, tabId]);

  return {
    isActive: isActiveRef.current,
    lastActivity: lastActivityRef.current,
  };
};
