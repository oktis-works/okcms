import { useEffect, useRef, useState, useCallback } from 'react';
import * as Y from 'yjs';
import { WebsocketProvider } from 'y-websocket';
import { Awareness } from 'y-protocols/awareness';

interface UserInfo {
  id: string;
  name: string;
  color: string;
  avatarUrl?: string;
}

interface UseCollaborationOptions {
  contentId: string;
  editor?: Record<string, unknown> | null; // TipTap Editor (optional)
  user: UserInfo;
  enabled?: boolean;
  onConnect?: () => void;
  onDisconnect?: () => void;
  onError?: (error: Error) => void;
}

interface UseCollaborationReturn {
  provider: WebsocketProvider | null;
  awareness: Awareness | null;
  isConnected: boolean;
  connectedUsers: UserInfo[];
  connect: () => void;
  disconnect: () => void;
}

// Generate consistent color for user based on ID
function getUserColor(userId: string): string {
  const colors = [
    '#FF6B6B', '#4ECDC4', '#45B7D1', '#FFBE0B', '#FB5607',
    '#8338EC', '#3A86FF', '#06D6A0', '#118AB2', '#EF476F',
  ];
  let hash = 0;
  for (let i = 0; i < userId.length; i++) {
    hash = userId.charCodeAt(i) + ((hash << 5) - hash);
  }
  return colors[Math.abs(hash) % colors.length];
}

export function useCollaboration({
  contentId,
  editor,
  user,
  enabled = true,
  onConnect,
  onDisconnect,
  onError,
}: UseCollaborationOptions): UseCollaborationReturn {
  const providerRef = useRef<WebsocketProvider | null>(null);
  const awarenessRef = useRef<Awareness | null>(null);
  const [isConnected, setIsConnected] = useState(false);
  const [connectedUsers, setConnectedUsers] = useState<UserInfo[]>([]);
  const userColorRef = useRef(getUserColor(user.id));

  // Initialize WebSocket provider
  const connect = useCallback(() => {
    if (!enabled || !contentId || providerRef.current) return;

    const wsUrl = `${window.location.protocol === 'https:' ? 'wss:' : 'ws:'}//${window.location.host}/api/v1/collaboration/${contentId}`;
    
    const doc = new Y.Doc();
    const provider = new WebsocketProvider(wsUrl, contentId, doc, {
      connect: true,
      params: {
        token: getCsrfToken() || '',
      },
    });

    providerRef.current = provider;
    awarenessRef.current = provider.awareness;

    // Set local user info in awareness
    provider.awareness.setLocalState({
      user: {
        id: user.id,
        name: user.name,
        color: userColorRef.current,
        avatarUrl: user.avatarUrl,
      },
    });

    // Handle connection status
    provider.on('status', (event: { status: string }) => {
      const connected = event.status === 'connected';
      setIsConnected(connected);
      if (connected) {
        onConnect?.();
      } else {
        onDisconnect?.();
      }
    });

    // Handle awareness updates (other users' cursors/selections)
    provider.awareness.on('change', () => {
      const states = Array.from(provider.awareness.getStates().entries())
        .map(([clientId, state]) => state?.user)
        .filter((u): u is UserInfo => !!u && u.id !== user.id);
      
      setConnectedUsers(states);
    });

    // Handle errors
    provider.ws?.addEventListener('error', (event: Event) => {
      const error = new Error('WebSocket connection error');
      onError?.(error);
    });

    // Note: TipTap collaboration integration requires extensions to be added
    // at editor creation time. This hook provides the WebSocket provider
    // and awareness for manual integration.
    if (editor && provider) {
      // Store provider and awareness on editor for access in components
      (editor as any).collaborationProvider = provider;
      (editor as any).collaborationAwareness = provider.awareness;
    }

    console.log('[collaboration] Connected to collaboration', { contentId });
  }, [contentId, editor, user, enabled, onConnect, onDisconnect, onError]);

  // Disconnect and cleanup
  const disconnect = useCallback(() => {
    const provider = providerRef.current;
    if (provider) {
      provider.destroy();
      providerRef.current = null;
      awarenessRef.current = null;
      setIsConnected(false);
      setConnectedUsers([]);
      console.log('[collaboration] Disconnected from collaboration', { contentId });
    }
  }, [contentId]);

  // Auto-connect when enabled
  useEffect(() => {
    if (enabled) {
      connect();
    }
    return () => disconnect();
  }, [enabled, connect, disconnect]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (providerRef.current) {
        providerRef.current.destroy();
      }
    };
  }, []);

  return {
    provider: providerRef.current,
    awareness: awarenessRef.current,
    isConnected,
    connectedUsers,
    connect,
    disconnect,
  };
}

// Helper to get CSRF token from cookies
function getCsrfToken(): string {
  const cookies = document.cookie.split(';').map(c => c.trim());
  const csrfCookie = cookies.find(c => c.startsWith('csrf_token='));
  return csrfCookie ? decodeURIComponent(csrfCookie.slice('csrf_token='.length)) : '';
}

export type { UserInfo };