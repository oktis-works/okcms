import { useCollaboration, UserInfo } from '@/hooks/useCollaboration';
import { Users, Wifi, WifiOff, Eye } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Tooltip, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { ScrollArea } from '@/components/ui/scroll-area';
import { useTranslation } from '@/hooks/useTranslation';

interface CollaborationToolbarProps {
  contentId: string;
  editor?: Record<string, unknown> | null; // TipTap Editor (optional)
  user: UserInfo;
  enabled?: boolean;
}

export function CollaborationToolbar({
  contentId,
  editor,
  user,
  enabled = true,
}: CollaborationToolbarProps) {
  const { t } = useTranslation();
  const {
    isConnected,
    connectedUsers,
    connect,
    disconnect,
  } = useCollaboration({
    contentId,
    editor,
    user,
    enabled,
  });

  const allUsers = [user, ...connectedUsers];

  if (!enabled) return null;

  return (
    <TooltipProvider>
      <div className="flex items-center gap-2 border-l pl-4">
        {/* Connection Status */}
        <Tooltip
          content={isConnected ? 'Connected - click to disconnect' : 'Disconnected - click to connect'}
        >
          <TooltipTrigger asChild>
            <Button
              variant={isConnected ? 'default' : 'outline'}
              size="icon"
              onClick={isConnected ? disconnect : connect}
              disabled={false}
              className={isConnected ? 'text-green-600' : 'text-gray-400'}
            >
              {isConnected ? <Wifi className="h-4 w-4" /> : <WifiOff className="h-4 w-4" />}
            </Button>
          </TooltipTrigger>
        </Tooltip>

        {/* Connected Users Popover */}
        <Popover>
          <PopoverTrigger asChild>
            <Button variant="ghost" size="icon" className="relative">
              <Users className="h-4 w-4" />
              <span className="absolute -top-1 -right-1 bg-primary text-primary-foreground text-xs rounded-full h-5 w-5 flex items-center justify-center">
                {allUsers.length}
              </span>
            </Button>
          </PopoverTrigger>
          <PopoverContent side="bottom" align="start" className="w-64 p-0">
            <div className="p-3 border-b flex items-center justify-between">
              <h4 className="font-medium">{t('collab.connectedEditors')}</h4>
              <span className="text-sm text-muted-foreground">{allUsers.length} pessoa{allUsers.length !== 1 ? 's' : ''}</span>
            </div>
            <ScrollArea className="max-h-64">
              <div className="p-2 space-y-2">
                {allUsers.map((u) => (
                  <div key={u.id} className="flex items-center gap-3">
                    <Avatar className="h-8 w-8">
                      <AvatarImage src={u.avatarUrl} alt={u.name} />
                      <AvatarFallback style={{ backgroundColor: u.color }}>
                        {u.name.charAt(0).toUpperCase()}
                      </AvatarFallback>
                    </Avatar>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-medium truncate">{u.name}</span>
                        {u.id === user.id && (
                          <span className="text-xs bg-primary/10 text-primary px-1.5 py-0.5 rounded">You</span>
                        )}
                      </div>
                      <div className="flex items-center gap-1 text-xs text-muted-foreground">
                        <span style={{ color: u.color }} className="font-medium">●</span>
                        <span>{t('collab.cursorColor')}</span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </ScrollArea>
          </PopoverContent>
        </Popover>

        {/* Show/Hide Cursors Toggle */}
        <Tooltip content="Toggle other users' cursors">
          <TooltipTrigger asChild>
            <Button variant="ghost" size="icon" onClick={() => toggleCursors(editor)}>
              <Eye className="h-4 w-4" />
            </Button>
          </TooltipTrigger>
        </Tooltip>
      </div>
    </TooltipProvider>
  );
}

// Toggle cursor visibility in editor
interface TipTapEditor {
  extensionManager?: { extensions: Array<{ name: string; options: { hidden: boolean } }> };
  view?: { dispatch: (tr: unknown) => void; state: { tr: { setMeta: (key: string, value: boolean) => unknown } } };
}

function toggleCursors(editor: TipTapEditor | null | undefined) {
  if (!editor || !editor.extensionManager || !editor.view) return;
  
  // Find collaboration cursor extension and toggle
  const cursorExtension = editor.extensionManager.extensions.find(
    (ext) => ext.name === 'collaborationCursor'
  );
  
  if (cursorExtension) {
    cursorExtension.options.hidden = !cursorExtension.options.hidden;
    editor.view.dispatch(editor.view.state.tr.setMeta('collabCursorToggle', true));
  }
}