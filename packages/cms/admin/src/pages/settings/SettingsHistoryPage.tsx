import { useState, useEffect } from 'react';
import { useTranslation } from '@/hooks/useTranslation';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { api } from '@/lib/api';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';

import { Clock, User, ArrowLeft } from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';
import { ptBR } from 'date-fns/locale';

interface OptionHistoryEntry {
  id: string;
  optionId: string;
  oldValue: unknown;
  newValue: unknown;
  changedBy: {
    id: string;
    name: string | null;
    email: string;
  };
  changedAt: string;
}

interface OptionInfo {
  id: string;
  optionKey: string;
}

export function SettingsHistoryPage() {
  const { t } = useTranslation();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const [history, setHistory] = useState<OptionHistoryEntry[]>([]);
  const [option, setOption] = useState<OptionInfo | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const optionKey = searchParams.get('key');

  useEffect(() => {
    if (!optionKey) return;
    loadHistory();
  }, [optionKey]);

  const loadHistory = async () => {
    try {
      setLoading(true);
      // First fetch the option by key to get its ID
      const optionResp = await api.get(`/api/v1/settings/${optionKey}`);
      const optionData = optionResp.data.data;
      setOption(optionData);

      // Then load the history
      const historyResp = await api.get(`/api/v1/settings/history/${optionKey}`);
      setHistory(historyResp.data.data);
    } catch (err) {
      setError(t('cms.settingsHistory.failedToLoad'));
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

  if (error || !option) {
    return (
      <div className="flex h-screen items-center justify-center">
        <Card>
          <CardContent className="p-8 text-center">
            <Clock className="h-8 w-8 text-muted-foreground mx-auto mb-4" />
            <CardTitle>{error || 'Configuration not found'}</CardTitle>
            <Button onClick={() => navigate(-1)} variant="outline">
              <ArrowLeft className="h-4 w-4 mr-2" /> {t('cms.common.back')}
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <CardHeader>
            <CardTitle>{t('cms.settingsHistory.title')}</CardTitle>
            <CardDescription>
              {t('cms.settingsHistory.configuration')} <span className="font-mono text-sm">{option.optionKey}</span>
            </CardDescription>
          </CardHeader>
        </div>
        <div className="flex items-center gap-2">
          <Button
            onClick={() => navigate('/settings')}
            variant="outline"
          >
            <ArrowLeft className="h-4 w-4 mr-2" /> {t('cms.settingsHistory.backToSettings')}
          </Button>
        </div>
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
                  <TableHead>{t('cms.settingsHistory.changedAt')}</TableHead>
                  <TableHead>User</TableHead>
                  <TableHead>Valor {t('cms.common.previous')}</TableHead>
                  <TableHead>{t('cms.settingsHistory.newValue')}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {history.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={4} className="text-center py-8 text-muted-foreground">
                      {t('cms.settingsHistory.noChanges')}
                    </TableCell>
                  </TableRow>
                ) : (
                  history.map((entry) => (
                    <TableRow key={entry.id}>
                      <TableCell>
                        {formatDistanceToNow(new Date(entry.changedAt), { addSuffix: true, locale: ptBR })}
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <User className="h-4 w-4 text-muted-foreground" />
                          <span>{entry.changedBy.name || entry.changedBy.email}</span>
                        </div>
                      </TableCell>
                      <TableCell className="font-mono text-xs">
                        {formatValue(entry.oldValue)}
                      </TableCell>
                      <TableCell className="font-mono text-xs">
                        {formatValue(entry.newValue)}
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