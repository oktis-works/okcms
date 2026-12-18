import { useEffect, useState } from 'react';
import { useTranslation } from '@/hooks/useTranslation';
import { Link } from 'react-router-dom';
import { api } from '@/lib/api';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Users, Wifi, Trash2, RefreshCw, Eye } from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';
import { useConfirm } from '@/hooks/useConfirm';
import { useToast } from '@/hooks/useToast';

interface CollaborationSession {
  contentId: string;
  contentTitle: string;
  contentType: string;
  activeUsers: number;
  connectedUsers: Array<{
    id: string;
    name: string;
    color: string;
    lastActive: string;
  }>;
  createdAt: string;
  lastActivity: string;
}

export function CollaborationPage() {
  const { t } = useTranslation();
  const { confirm } = useConfirm();
  const { toast } = useToast();
  const [sessions, setSessions] = useState<CollaborationSession[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [collaborationEnabled, setCollaborationEnabled] = useState(true);
  const [savingConfig, setSavingConfig] = useState(false);

  const fetchSessions = async () => {
    try {
      setLoading(true);
      const response = await api.get('/api/v1/collaboration/sessions');
      // The route answers `{ sessions: [...] }`.
      setSessions(response.data?.sessions ?? []);
    } catch (err) {
      setError(t('cms.collab.failedToLoadSessions'));
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const terminateSession = async (contentId: string) => {
    const confirmed = await confirm({
      title: t('cms.collab.endSessionTitle'),
      description: t('cms.collab.endSessionConfirm'),
      variant: 'destructive',
    });
    if (!confirmed) return;

    try {
      await api.post(`/api/v1/collaboration/sessions/${contentId}/terminate`);
      await fetchSessions();
    } catch (err) {
      toast.error(t('cms.collab.failedToEndSession'));
      console.error(err);
    }
  };

  const refreshSessions = async () => {
    await fetchSessions();
  };

  useEffect(() => {
    void fetchSessions();
    void api.get('/api/v1/collaboration/config')
      .then((response) => setCollaborationEnabled(response.data?.enabled !== false))
      .catch(() => undefined);
  }, []);

  const updateCollaborationConfig = async (enabled: boolean) => {
    setSavingConfig(true);
    try {
      const response = await api.patch('/api/v1/collaboration/config', { enabled });
      setCollaborationEnabled(response.data?.enabled === true);
      toast.success(t('cms.settings.saved'));
    } catch (err) {
      toast.error(t('cms.common.error'));
      console.error(err);
    } finally {
      setSavingConfig(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">{t('cms.collab.realTime')}</h1>
          <p className="text-muted-foreground">{t('cms.collab.manageSessions')}</p>
        </div>
        <Button onClick={refreshSessions} disabled={loading} variant="outline">
          <RefreshCw className="h-4 w-4 mr-2" /> {t('cms.common.update')}
        </Button>
      </div>

      {error && (
        <div className="bg-destructive/10 border border-destructive/20 text-destructive p-4 rounded-lg">
          {error}
        </div>
      )}

      <Card>
        <CardHeader>
          <CardTitle>{t('cms.collab.realTime')}</CardTitle>
        </CardHeader>
        <CardContent className="flex items-center justify-between gap-4">
          <p className="text-sm text-muted-foreground">{t('cms.collab.manageSessions')}</p>
          <Switch
            checked={collaborationEnabled}
            disabled={savingConfig}
            onCheckedChange={updateCollaborationConfig}
            aria-label={t('cms.collab.realTime')}
          />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>{t('cms.collab.activeSessions')}</CardTitle>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="flex justify-center py-8">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
            </div>
          ) : sessions.length === 0 ? (
            <div className="text-center py-12">
              <Users className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
              <h3 className="text-lg font-medium mb-2">{t('cms.collab.noActiveSession')}</h3>
              <p className="text-muted-foreground">{t('cms.collab.sessionsAppearHere')}</p>
            </div>
          ) : (
            <ScrollArea className="max-h-[600px]">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>{t('cms.nav.content')}</TableHead>
                    <TableHead>{t('cms.common.type')}</TableHead>
                    <TableHead className="text-center">{t('cms.collab.users')}</TableHead>
                    <TableHead>{t('cms.collab.started')}</TableHead>
                    <TableHead>{t('cms.collab.lastActivity')}</TableHead>
                    <TableHead className="text-right">{t('cms.common.actions')}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {sessions.map((session) => (
                    <TableRow key={session.contentId}>
                      <TableCell>
                        <Link to={`/content/edit/${session.contentId}`} className="font-medium hover:underline">
                          {session.contentTitle}
                        </Link>
                      </TableCell>
                      <TableCell>
                        <Badge variant="secondary">{session.contentType}</Badge>
                      </TableCell>
                      <TableCell className="text-center">
                        <div className="flex items-center justify-center gap-1">
                          <Wifi className="h-4 w-4 text-green-500" />
                          <span className="font-medium">{session.activeUsers}</span>
                          <Badge variant="outline" className="ml-1">
                            {t('collab.online', { count: session.connectedUsers.length })}
                          </Badge>
                        </div>
                      </TableCell>
                      <TableCell>
                        {formatDistanceToNow(new Date(session.createdAt), { addSuffix: true })}
                      </TableCell>
                      <TableCell>
                        {formatDistanceToNow(new Date(session.lastActivity), { addSuffix: true })}
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex items-center justify-end gap-2">
                          <Link to={`/content/edit/${session.contentId}`} className="text-sm text-primary hover:underline">
                            <Eye className="h-4 w-4 inline mr-1" /> {t('cms.common.edit')}
                          </Link>
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => terminateSession(session.contentId)}
                            className="text-destructive hover:text-destructive"
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </ScrollArea>
          )}
        </CardContent>
      </Card>

      {/* Stats Cards */}
      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-muted-foreground">{t('cms.collab.totalSessions')}</p>
                <p className="text-3xl font-bold">{sessions.length}</p>
              </div>
              <Users className="h-12 w-12 text-muted-foreground" />
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-muted-foreground">{t('cms.collab.usersEditing')}</p>
                <p className="text-3xl font-bold">
                  {sessions.reduce((sum, s) => sum + s.activeUsers, 0)}
                </p>
              </div>
              <Users className="h-12 w-12 text-muted-foreground" />
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-muted-foreground">{t('cms.collab.contentTypes')}</p>
                <p className="text-3xl font-bold">
                  {new Set(sessions.map(s => s.contentType)).size}
                </p>
              </div>
              <Wifi className="h-12 w-12 text-muted-foreground" />
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
