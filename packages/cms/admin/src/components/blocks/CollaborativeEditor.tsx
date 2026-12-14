'use client';

import { useEffect, useRef, useState } from 'react';
import * as Y from 'yjs';
import { WebsocketProvider } from 'y-websocket';
import { Textarea } from '@/components/ui/textarea';
import { useTranslation } from '@/hooks/useTranslation';

interface CollaborativeEditorProps {
  contentId: string;
  content: Record<string, unknown>;
  onChange: (content: Record<string, unknown>) => void;
  user: {
    id: string;
    name: string;
    color: string;
    avatarUrl?: string;
  };
  enabled?: boolean;
}

export function CollaborativeEditor({
  contentId,
  content,
  onChange,
  user,
  enabled = true,
}: CollaborativeEditorProps) {
  const { t } = useTranslation();
  const editorRef = useRef<HTMLTextAreaElement>(null);
  const docRef = useRef<Y.Doc | null>(null);
  const [isConnected, setIsConnected] = useState(false);
  const [connectedUsers, setConnectedUsers] = useState<Array<{ id: string; name: string; color: string }>>([]);

  const contentString = typeof content === 'string' ? content : JSON.stringify(content ?? {});

  useEffect(() => {
    if (!enabled || !contentId) return;

    const doc = new Y.Doc();
    docRef.current = doc;
    const wsUrl = `${window.location.protocol === 'https:' ? 'wss:' : 'ws:'}//${window.location.host}/api/v1/collaboration/${contentId}`;
    const provider = new WebsocketProvider(wsUrl, contentId, doc, {
      connect: true,
      params: {
        token: '',
      },
    });

    provider.awareness.setLocalState({
      user: {
        id: user.id,
        name: user.name,
        color: user.color || '#2563eb',
        avatarUrl: user.avatarUrl,
      },
    });

    provider.on('status', ({ status }: { status: string }) => {
      setIsConnected(status === 'connected');
    });

    provider.awareness.on('change', () => {
      const states = Array.from(provider.awareness.getStates().values())
        .map((state: any) => state?.user)
        .filter((u: any) => !!u && u.id !== user.id);
      setConnectedUsers(states);
    });

    doc.getText().observe((_event: any) => {
      const text = doc.getText().toString();
      try {
        const parsed = JSON.parse(text);
        onChange(parsed);
      } catch {
        onChange({ content: text });
      }
    });

    if (contentString) {
      doc.getText().insert(0, contentString);
    }

    return () => {
      provider.destroy();
      doc.destroy();
    };
  }, [contentId, user, enabled, contentString]);

  if (!enabled || !contentId) {
    return (
      <div className="h-96 border rounded-lg p-4 text-center text-muted-foreground">
        <p>{t('collab.unavailable')}</p>
      </div>
    );
  }

  return (
    <div className="space-y-2">
      <div className="flex items-center gap-2 px-2 py-1 bg-muted/50 rounded-lg text-xs">
        <span
          className={`w-2 h-2 rounded-full ${isConnected ? 'bg-green-500' : 'bg-yellow-500'}`}
        />
        <span className="font-medium">{isConnected ? 'Conectado' : 'Conectando...'}</span>
        <span className="text-muted-foreground">
          {connectedUsers.length} outro{connectedUsers.length !== 1 ? 's' : ''} editando
        </span>
      </div>

      <div className="relative">
        <Textarea
          ref={editorRef}
          className="min-h-[400px] p-4 font-mono text-sm bg-muted"
          value={contentString}
          onChange={() => {
            const text = editorRef.current?.value || '';
            if (editorRef.current) {
              editorRef.current.value = text;
            }
            docRef.current?.getText().delete(0, docRef.current.getText().length);
            docRef.current?.getText().insert(0, text);
            try {
              onChange(JSON.parse(text));
            } catch {
              onChange({ content: text });
            }
          }}
        />
      </div>

      {connectedUsers.length > 0 && (
        <div className="flex items-center gap-2 px-2 py-1 bg-primary/10 rounded-lg text-xs">
          <span className="font-medium">{t('collab.editingTogether')}</span>
          {connectedUsers.map((u) => (
            <span key={u.id} className="flex items-center gap-1">
              <span className={`w-2 h-2 rounded-full`} style={{ backgroundColor: u.color }} />
              <span className="text-xs truncate max-w-[100px]">{u.name}</span>
            </span>
          ))}
        </div>
      )}
    </div>
  );
}