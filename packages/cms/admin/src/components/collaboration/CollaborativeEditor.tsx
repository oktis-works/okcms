import { useEffect, useRef, useState, useCallback, useMemo } from 'react';
import * as Y from 'yjs';
import { WebsocketProvider } from 'y-websocket';
import { useEditor, EditorContent } from '@tiptap/react';
import Collaboration from '@tiptap/extension-collaboration';
import StarterKit from '@tiptap/starter-kit';
import Placeholder from '@tiptap/extension-placeholder';
import Image from '@tiptap/extension-image';
import TextAlign from '@tiptap/extension-text-align';
import Color from '@tiptap/extension-color';
import Highlight from '@tiptap/extension-highlight';
import { getCsrfToken } from '@/lib/csrf';
import { Bold, Italic, Code, Strikethrough, Heading1, Heading2, Heading3, Quote, List, ListOrdered, Undo, Redo, Link as LinkIcon, Image as ImageIcon, AlignLeft, AlignCenter, AlignRight, AlignJustify, Highlighter, Underline as UnderlineIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Separator } from '@/components/ui/separator';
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
  const docRef = useRef<Y.Doc>(useMemo(() => new Y.Doc(), []));
  const providerRef = useRef<WebsocketProvider | null>(null);
  const [isConnected, setIsConnected] = useState(false);
  const [connectedUsers, setConnectedUsers] = useState<Array<{ id: string; name: string; color: string }>>([]);
  const [isMounted, setIsMounted] = useState(false);
  const contentString = typeof content === 'string' ? content : JSON.stringify(content ?? {});

  // Initialize Yjs doc and WebSocket provider
  useEffect(() => {
    if (!enabled || !contentId) return;

    const doc = docRef.current;

    // Y-WebSocketProvider constrói a URL como serverUrl + '/' + roomname.
    // Por isso a URL base deve terminar em /collaboration (sem o contentId)
    // e o contentId vai como roomname — caso contrário o UUID fica duplicado.
    const wsUrl = `${window.location.protocol === 'https:' ? 'wss:' : 'ws:'}//${window.location.host}/api/v1/collaboration`;
    const provider = new WebsocketProvider(wsUrl, contentId, doc, {
      connect: true,
      params: { token: getCsrfToken() || '' },
    });
    providerRef.current = provider;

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

    return () => {
      provider.destroy();
    };
  }, [contentId, user, enabled, contentString]);

  // Initialize TipTap editor with collaboration extensions
  const editor = useEditor({
    extensions: [
      // StarterKit já inclui Link, Underline e UndoRedo. Desabilitamos UndoRedo
      // porque o Collaboration gerencia seu próprio history via Yjs (sem isso
      // ocorre warning de incompatibilidade entre collaboration e undo-redo).
      // Link e Underline vêm do StarterKit, portanto não precisam ser adicionados
      // separadamente (evita extensões duplicadas).
      StarterKit.configure({ undoRedo: false }),
      Collaboration.configure({ document: docRef.current }),
      Placeholder.configure({ placeholder: t('cms.collab.startWriting') || 'Start writing...' }),
      Image.configure({ HTMLAttributes: { class: 'rounded-lg max-w-full h-auto' } }),
      TextAlign.configure({ types: ['heading', 'paragraph'] }),
      Color,
      Highlight.configure({ multicolor: true }),
    ],
    content: contentString && contentString !== '{}' ? contentString : '<p></p>',
    editorProps: {
      attributes: {
        class: 'prose prose-lg max-w-none focus:outline-none min-h-[400px] p-4',
      },
    },
    onUpdate: ({ editor }) => {
      const json = editor.getJSON();
      onChange(json);
    },
    onCreate: () => {
      // The Collaboration extension binds this editor to the shared Y.Doc.
    },
  }, [contentId, onChange, t]);

  // Sync content from props to editor
  useEffect(() => {
    if (editor && contentString && contentString !== '{}') {
      const editorJson = JSON.stringify(editor.getJSON());
      if (editorJson !== contentString) {
        try {
          editor.commands.setContent(contentString);
        } catch {
          // Ignore parse errors
        }
      }
    }
  }, [contentString, editor]);

  if (!enabled || !contentId) {
    return (
      <div className="h-96 border rounded-lg p-4 text-center text-muted-foreground">
        <p>{t('cms.collab.unavailable')}</p>
      </div>
    );
  }

  if (!isMounted) {
    setIsMounted(true);
  }

  const addLink = useCallback(() => {
    const url = prompt(t('cms.collab.linkUrl') || 'URL do link:');
    if (url && editor) {
      editor.chain().focus().setLink({ href: url }).run();
    }
  }, [editor, t]);

  const addImage = useCallback(() => {
    const url = prompt(t('cms.collab.imageUrl') || 'URL da imagem:');
    if (url && editor) {
      editor.chain().focus().setImage({ src: url }).run();
    }
  }, [editor, t]);

  const setAlign = useCallback((alignment: 'left' | 'center' | 'right' | 'justify') => {
    editor?.chain().focus().setTextAlign(alignment).run();
  }, [editor]);

  return (
    <div className="space-y-2">
      {/* Connection status bar */}
      <div className="flex items-center justify-between px-2 py-1 bg-muted/50 rounded-lg text-xs">
        <div className="flex items-center gap-2">
          <span className={`w-2 h-2 rounded-full ${isConnected ? 'bg-green-500' : 'bg-yellow-500'}`} />
          <span className="font-medium">{isConnected ? t('cms.collab.connected') : t('cms.collab.connecting')}</span>
          <span className="text-muted-foreground">
            {connectedUsers.length} outro{connectedUsers.length !== 1 ? 's' : ''} editando
          </span>
        </div>
        <div className="flex items-center gap-1">
          {connectedUsers.map((u) => (
            <span key={u.id} className="flex items-center gap-1" title={u.name}>
              <span className="w-2 h-2 rounded-full" style={{ backgroundColor: u.color }} />
            </span>
          ))}
        </div>
      </div>

      {/* Toolbar */}
      <div className="flex flex-wrap gap-1 p-2 bg-muted/30 rounded-lg border">
        <div className="flex items-center gap-1">
          <Button
            type="button"
            variant="outline"
            size="icon"
            onClick={() => editor?.chain().focus().toggleHeading({ level: 1 }).run()}
            disabled={!editor?.can().toggleHeading({ level: 1 })}
            aria-label={t('cms.collab.heading1') || 'Heading 1'}
            title={t('cms.collab.heading1') || 'Heading 1'}
          >
            <Heading1 className="h-4 w-4" />
          </Button>
          <Button
            type="button"
            variant="outline"
            size="icon"
            onClick={() => editor?.chain().focus().toggleHeading({ level: 2 }).run()}
            disabled={!editor?.can().toggleHeading({ level: 2 })}
            aria-label={t('cms.collab.heading2') || 'Heading 2'}
            title={t('cms.collab.heading2') || 'Heading 2'}
          >
            <Heading2 className="h-4 w-4" />
          </Button>
          <Button
            type="button"
            variant="outline"
            size="icon"
            onClick={() => editor?.chain().focus().toggleHeading({ level: 3 }).run()}
            disabled={!editor?.can().toggleHeading({ level: 3 })}
            aria-label={t('cms.collab.heading3') || 'Heading 3'}
            title={t('cms.collab.heading3') || 'Heading 3'}
          >
            <Heading3 className="h-4 w-4" />
          </Button>
        </div>

        <Separator orientation="vertical" className="h-6 mx-1" />

        <div className="flex items-center gap-1">
          <Button
            type="button"
            variant="outline"
            size="icon"
            onClick={() => editor?.chain().focus().toggleBold().run()}
            disabled={!editor?.can().toggleBold()}
            aria-label={t('cms.collab.bold') || 'Bold'}
            title={t('cms.collab.bold') || 'Bold'}
          >
            <Bold className="h-4 w-4" />
          </Button>
          <Button
            type="button"
            variant="outline"
            size="icon"
            onClick={() => editor?.chain().focus().toggleItalic().run()}
            disabled={!editor?.can().toggleItalic()}
            aria-label={t('cms.collab.italic') || 'Italic'}
            title={t('cms.collab.italic') || 'Italic'}
          >
            <Italic className="h-4 w-4" />
          </Button>
          <Button
            type="button"
            variant="outline"
            size="icon"
            onClick={() => editor?.chain().focus().toggleStrike().run()}
            disabled={!editor?.can().toggleStrike()}
            aria-label={t('cms.collab.strike') || 'Strikethrough'}
            title={t('cms.collab.strike') || 'Strikethrough'}
          >
            <Strikethrough className="h-4 w-4" />
          </Button>
          <Button
            type="button"
            variant="outline"
            size="icon"
            onClick={() => editor?.chain().focus().toggleUnderline().run()}
            disabled={!editor?.can().toggleUnderline()}
            aria-label={t('cms.collab.underline') || 'Underline'}
            title={t('cms.collab.underline') || 'Underline'}
          >
            <UnderlineIcon className="h-4 w-4" />
          </Button>
          <Button
            type="button"
            variant="outline"
            size="icon"
            onClick={() => editor?.chain().focus().toggleHighlight().run()}
            disabled={!editor?.can().toggleHighlight()}
            aria-label={t('cms.collab.highlight') || 'Highlight'}
            title={t('cms.collab.highlight') || 'Highlight'}
          >
            <Highlighter className="h-4 w-4" />
          </Button>
          <Button
            type="button"
            variant="outline"
            size="icon"
            onClick={() => editor?.chain().focus().toggleCode().run()}
            disabled={!editor?.can().toggleCode()}
            aria-label={t('cms.collab.code') || 'Inline Code'}
            title={t('cms.collab.code') || 'Inline Code'}
          >
            <Code className="h-4 w-4" />
          </Button>
        </div>

        <Separator orientation="vertical" className="h-6 mx-1" />

        <div className="flex items-center gap-1">
          <Button
            type="button"
            variant="outline"
            size="icon"
            onClick={() => editor?.chain().focus().toggleBulletList().run()}
            disabled={!editor?.can().toggleBulletList()}
            aria-label={t('cms.collab.bulletList') || 'Bullet List'}
            title={t('cms.collab.bulletList') || 'Bullet List'}
          >
            <List className="h-4 w-4" />
          </Button>
          <Button
            type="button"
            variant="outline"
            size="icon"
            onClick={() => editor?.chain().focus().toggleOrderedList().run()}
            disabled={!editor?.can().toggleOrderedList()}
            aria-label={t('cms.collab.orderedList') || 'Ordered List'}
            title={t('cms.collab.orderedList') || 'Ordered List'}
          >
            <ListOrdered className="h-4 w-4" />
          </Button>
          <Button
            type="button"
            variant="outline"
            size="icon"
            onClick={() => editor?.chain().focus().toggleBlockquote().run()}
            disabled={!editor?.can().toggleBlockquote()}
            aria-label={t('cms.collab.quote') || 'Quote'}
            title={t('cms.collab.quote') || 'Quote'}
          >
            <Quote className="h-4 w-4" />
          </Button>
          <Button
            type="button"
            variant="outline"
            size="icon"
            onClick={addLink}
            disabled={!editor?.can().setLink({ href: '' })}
            aria-label={t('cms.collab.link') || 'Add Link'}
            title={t('cms.collab.link') || 'Add Link'}
          >
            <LinkIcon className="h-4 w-4" />
          </Button>
          <Button
            type="button"
            variant="outline"
            size="icon"
            onClick={addImage}
            disabled={!editor?.can().setImage({ src: '' })}
            aria-label={t('cms.collab.image') || 'Add Image'}
            title={t('cms.collab.image') || 'Add Image'}
          >
            <ImageIcon className="h-4 w-4" />
          </Button>
        </div>

        <Separator orientation="vertical" className="h-6 mx-1" />

        <div className="flex items-center gap-1">
          <Button
            type="button"
            variant="outline"
            size="icon"
            onClick={() => setAlign('left')}
            disabled={!editor?.can().setTextAlign('left')}
            aria-label={t('cms.collab.alignLeft') || 'Align Left'}
            title={t('cms.collab.alignLeft') || 'Align Left'}
          >
            <AlignLeft className="h-4 w-4" />
          </Button>
          <Button
            type="button"
            variant="outline"
            size="icon"
            onClick={() => setAlign('center')}
            disabled={!editor?.can().setTextAlign('center')}
            aria-label={t('cms.collab.alignCenter') || 'Align Center'}
            title={t('cms.collab.alignCenter') || 'Align Center'}
          >
            <AlignCenter className="h-4 w-4" />
          </Button>
          <Button
            type="button"
            variant="outline"
            size="icon"
            onClick={() => setAlign('right')}
            disabled={!editor?.can().setTextAlign('right')}
            aria-label={t('cms.collab.alignRight') || 'Align Right'}
            title={t('cms.collab.alignRight') || 'Align Right'}
          >
            <AlignRight className="h-4 w-4" />
          </Button>
          <Button
            type="button"
            variant="outline"
            size="icon"
            onClick={() => setAlign('justify')}
            disabled={!editor?.can().setTextAlign('justify')}
            aria-label={t('cms.collab.alignJustify') || 'Align Justify'}
            title={t('cms.collab.alignJustify') || 'Align Justify'}
          >
            <AlignJustify className="h-4 w-4" />
          </Button>
        </div>

        <Separator orientation="vertical" className="h-6 mx-1" />

        <div className="flex items-center gap-1">
          <Button
            type="button"
            variant="outline"
            size="icon"
            onClick={() => editor?.chain().focus().undo().run()}
            disabled={!editor?.can().undo()}
            aria-label={t('cms.collab.undo') || 'Undo'}
            title={t('cms.collab.undo') || 'Undo'}
          >
            <Undo className="h-4 w-4" />
          </Button>
          <Button
            type="button"
            variant="outline"
            size="icon"
            onClick={() => editor?.chain().focus().redo().run()}
            disabled={!editor?.can().redo()}
            aria-label={t('cms.collab.redo') || 'Redo'}
            title={t('cms.collab.redo') || 'Redo'}
          >
            <Redo className="h-4 w-4" />
          </Button>
        </div>
      </div>

      {/* Editor Content */}
      <div className="border rounded-lg bg-background">
        <EditorContent editor={editor} />
      </div>

      {/* Connected users */}
      {connectedUsers.length > 0 && (
        <div className="flex items-center gap-2 px-2 py-1 bg-primary/10 rounded-lg text-xs">
          <span className="font-medium">{t('cms.collab.editingTogether')}</span>
          {connectedUsers.map((u) => (
            <span key={u.id} className="flex items-center gap-1">
              <span className="w-2 h-2 rounded-full" style={{ backgroundColor: u.color }} />
              <span className="text-xs truncate max-w-[100px]">{u.name}</span>
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
