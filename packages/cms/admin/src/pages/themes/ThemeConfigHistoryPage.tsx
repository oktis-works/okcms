import { useState, useEffect } from 'react';
import { useTranslation } from '@/hooks/useTranslation';
import { useParams, useNavigate } from 'react-router-dom';
import { api } from '@/lib/api';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';

import { Clock, User, ArrowLeft } from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';
import { ptBR } from 'date-fns/locale';

import { tr } from '@/lib/translate';
interface ThemeConfigHistoryEntry {
  id: string;
  themeId: string;
  configSnapshot: unknown;
  changeSummary: string;
  changedBy: {
    id: string;
    name: string | null;
    email: string;
  };
  createdAt: string;
}

export function ThemeConfigHistoryPage() {
  const { t } = useTranslation();
  const { id } = useParams();
  const navigate = useNavigate();
  const [history, setHistory] = useState<ThemeConfigHistoryEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!id) return;
    loadHistory();
  }, [id]);

  const loadHistory = async () => {
    try {
      setLoading(true);
      const response = await api.get(`/api/v1/themes/${id}/config/history`);
      setHistory(response.data.data);
    } catch (err) {
      setError(tr('Failed to load theme configuration history'));
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const formatValue = (value: unknown): string => {
    if (value === null || value === undefined) return '—';
    if (typeof value === 'object') return JSON.stringify(value);
    return String(value);
  };

  if (loading) {
    return (
      <div className="flex h-screen items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex h-screen items-center justify-center">
        <Card>
          <CardContent className="p-8 text-center">
            <Clock className="h-8 w-8 text-muted-foreground mx-auto mb-4" />
            <CardTitle>{error}</CardTitle>
            <Button onClick={() => navigate(-1)} variant="outline">
              <ArrowLeft className="h-4 w-4 mr-2" /> {tr('Back')}
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <CardHeader>
          <CardTitle>{tr('Theme configuration history')}</CardTitle>
          <CardDescription>{tr('Configuration changes for the selected theme')}</CardDescription>
        </CardHeader>
        <Button
          onClick={() => navigate('/themes')}
          variant="outline"
        >
          <ArrowLeft className="h-4 w-4 mr-2" /> {tr('Back aos Themes')}
        </Button>
      </div>

      {error && (
        <div className="bg-destructive/10 border border-destructive/20 text-destructive p-4 rounded-lg">
          {error}
        </div>
      )}

      <Card>
        <CardContent>
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{tr('Alterado em')}</TableHead>
                  <TableHead>User</TableHead>
                  <TableHead>Excerpt</TableHead>
                  <TableHead>Configuration {t('common.previous')}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {history.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={4} className="text-center py-8 text-muted-foreground">
                      {tr('No changes recorded')}
                    </TableCell>
                  </TableRow>
                ) : (
                  history.map((entry) => (
                    <TableRow key={entry.id}>
                      <TableCell>
                        {formatDistanceToNow(new Date(entry.createdAt), { addSuffix: true, locale: ptBR })}
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <User className="h-4 w-4 text-muted-foreground" />
                          <span>{entry.changedBy.name || entry.changedBy.email}</span>
                        </div>
                      </TableCell>
                      <TableCell>
                        <span className="text-sm">{entry.changeSummary}</span>
                      </TableCell>
                      <TableCell className="font-mono text-xs">
                        {formatValue(entry.configSnapshot)}
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      {history.length > 0 && (
        <div className="flex justify-end">
          <Badge variant="outline">
            {history.length} change{history.length !== 1 ? 's' : ''} recorded{history.length !== 1 ? 's' : ''}
          </Badge>
        </div>
      )}
    </div>
  );
}