import { useEffect, useState } from 'react';
import { useTranslation } from '@/hooks/useTranslation';
import { Link } from 'react-router-dom';
import { api } from '@/lib/api';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Users, Wifi, Trash2, RefreshCw, Eye } from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';
import { useConfirm } from '@/hooks/useConfirm';
import { useToast } from '@/hooks/useToast';
import { ptBR } from 'date-fns/locale';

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

  const fetchSessions = async () => {
    try {
      setLoading(true);
      const response = await api.get('/collaboration/sessions');
      setSessions(response.data);
    } catch (err) {
      setError('Falha ao carregar sessões de colaboração');
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const terminateSession = async (contentId: string) => {
    const confirmed = await confirm({
      title: 'Encerrar sessão',
      description: 'Tem certeza que deseja encerrar esta sessão de colaboração?',
      variant: 'destructive',
    });
    if (!confirmed) return;

    try {
      await api.post(`/collaboration/sessions/${contentId}/terminate`);
      await fetchSessions();
    } catch (err) {
      toast.error('Falha ao encerrar sessão');
      console.error(err);
    }
  };

  const refreshSessions = async () => {
    await fetchSessions();
  };

  useEffect(() => {
    void fetchSessions();
  }, []);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">Colaboração em Tempo Real</h1>
          <p className="text-muted-foreground">Gerencie sessões de edição colaborativa ativas</p>
        </div>
        <Button onClick={refreshSessions} disabled={loading} variant="outline">
          <RefreshCw className="h-4 w-4 mr-2" /> Atualizar
        </Button>
      </div>

      {error && (
        <div className="bg-destructive/10 border border-destructive/20 text-destructive p-4 rounded-lg">
          {error}
        </div>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Sessões Ativas</CardTitle>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="flex justify-center py-8">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
            </div>
          ) : sessions.length === 0 ? (
            <div className="text-center py-12">
              <Users className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
              <h3 className="text-lg font-medium mb-2">Nenhuma sessão ativa</h3>
              <p className="text-muted-foreground">As sessões de colaboração aparecerão aqui quando usuários estiverem editando conteúdo juntos.</p>
            </div>
          ) : (
            <ScrollArea className="max-h-[600px]">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>{t('nav.content')}</TableHead>
                    <TableHead>{t('common.type')}</TableHead>
                    <TableHead className="text-center">Usuários</TableHead>
                    <TableHead>Iniciada</TableHead>
                    <TableHead>Última Atividade</TableHead>
                    <TableHead className="text-right">{t('common.actions')}</TableHead>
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
                            {session.connectedUsers.length} online
                          </Badge>
                        </div>
                      </TableCell>
                      <TableCell>
                        {formatDistanceToNow(new Date(session.createdAt), { addSuffix: true, locale: ptBR })}
                      </TableCell>
                      <TableCell>
                        {formatDistanceToNow(new Date(session.lastActivity), { addSuffix: true, locale: ptBR })}
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex items-center justify-end gap-2">
                          <Link to={`/content/edit/${session.contentId}`} className="text-sm text-primary hover:underline">
                            <Eye className="h-4 w-4 inline mr-1" /> {t('common.edit')}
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
                <p className="text-sm font-medium text-muted-foreground">Total de Sessões</p>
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
                <p className="text-sm font-medium text-muted-foreground">Usuários Editando</p>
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
                <p className="text-sm font-medium text-muted-foreground">Tipos de {t('nav.content')}</p>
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