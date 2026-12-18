import { useState, useEffect } from 'react';
import { useTranslation } from '@/hooks/useTranslation';
import { useConfirm } from '@/hooks/useConfirm';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { api } from '@/lib/api';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';

import { Calendar, AlertCircle, CheckCircle, XCircle, RefreshCw, Trash2 } from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';
import { ptBR } from 'date-fns/locale';

interface ScheduledAction {
  id: string;
  contentId: string;
  action: 'publish' | 'unpublish';
  scheduledAt: string;
  recurrence: unknown;
  status: 'pending' | 'processing' | 'completed' | 'failed' | 'cancelled';
  attempts: number;
  lastAttemptAt: string | null;
  errorMessage: string | null;
  createdAt: string;
  updatedAt: string;
  content: {
    id: string;
    title: string;
    slug: string;
    status: string;
  };
}

export function SchedulingListPage() {
  const { t } = useTranslation();
  const { confirm } = useConfirm();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const [schedules, setSchedules] = useState<ScheduledAction[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);

  const statusFilter = searchParams.get('status') || '';
  const actionFilter = searchParams.get('action') || '';

  useEffect(() => {
    loadSchedules();
  }, [page, statusFilter, actionFilter]);

  const loadSchedules = async () => {
    try {
      setLoading(true);
      const params = new URLSearchParams({
        page: page.toString(),
        limit: '20',
      });
      if (statusFilter) params.set('status', statusFilter);
      if (actionFilter) params.set('action', actionFilter);

      const response = await api.get(`/api/v1/scheduling?${params}`);
      setSchedules(response.data.data);
      setTotal(response.data.pagination.total);
    } catch (err) {
      setError(t('cms.scheduling.failedToLoad'));
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const cancelSchedule = async (id: string) => {
    const confirmed = await confirm({
      title: t('cms.scheduling.cancelConfirm'),
      description: t('cms.scheduling.cancelDescription'),
      variant: 'destructive',
    });
    if (!confirmed) return;
    try {
      await api.post(`/api/v1/scheduling/${id}/cancel`);
      await loadSchedules();
    } catch (err) {
      setError(t('cms.scheduler.failedToCancel'));
      console.error(err);
    }
  };

  const retrySchedule = async (id: string) => {
    try {
      await api.post(`/api/v1/scheduling/${id}/retry`);
      await loadSchedules();
    } catch (err) {
      setError(t('cms.scheduler.errorRetrying'));
      console.error(err);
    }
  };

  const statusVariants: Record<string, string> = {
    pending: 'bg-yellow-100 text-yellow-800',
    processing: 'bg-blue-100 text-blue-800',
    completed: 'bg-green-100 text-green-800',
    failed: 'bg-red-100 text-red-800',
    cancelled: 'bg-gray-100 text-gray-800',
  };

  const statusLabelKey = (status: string) => `scheduling.status.${status}`;

  const getStatusBadge = (status: string) => {
    return (
      <Badge className={statusVariants[status] || 'bg-gray-100 text-gray-800'}>
        {t(statusLabelKey(status))}
      </Badge>
    );
  };

  const getActionIcon = (action: string) => {
    return action === 'publish' ? (
      <CheckCircle className="h-4 w-4 text-green-600" />
    ) : (
      <XCircle className="h-4 w-4 text-red-600" />
    );
  };

  const formatScheduledAt = (dateStr: string) => {
    try {
      return formatDistanceToNow(new Date(dateStr), { addSuffix: true, locale: ptBR });
    } catch {
      return dateStr;
    }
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
            <AlertCircle className="h-8 w-8 text-muted-foreground mx-auto mb-4" />
            <CardTitle>{error}</CardTitle>
            <Button onClick={() => navigate('/scheduling')} variant="outline">
              {t('cms.common.retry')}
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
          <h1 className="text-3xl font-bold">{t('cms.scheduling.title')}</h1>
          <p className="text-muted-foreground">{t('cms.scheduler.description')}</p>
        </div>
        <Button
          onClick={() => navigate('/content/create')}
          variant="outline"
        >
          <Calendar className="h-4 w-4 mr-2" /> {t('cms.scheduling.addNew')}
        </Button>
      </div>

      {error && (
        <div className="bg-destructive/10 border border-destructive/20 text-destructive p-4 rounded-lg">
          {error}
        </div>
      )}

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-4 bg-muted/50 p-4 rounded-lg">
        <Label htmlFor="statusFilter" className="text-xs font-medium text-muted-foreground">
          {t('cms.common.status')}
        </Label>
        <Select
          value={statusFilter}
          onValueChange={(v: string) => {
            setPage(1);
            const params = new URLSearchParams(window.location.search);
            params.set('status', v);
            window.history.replaceState({}, '', `?${params}`);
          }}
        >
          <SelectTrigger id="statusFilter">
            <SelectValue placeholder={t('cms.common.selectAll')} />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="">{t('cms.scheduling.status.all')}</SelectItem>
            <SelectItem value="pending">{t('cms.scheduling.status.pending')}</SelectItem>
            <SelectItem value="processing">{t('cms.scheduling.status.processing')}</SelectItem>
            <SelectItem value="completed">{t('cms.scheduling.status.completed')}</SelectItem>
            <SelectItem value="failed">{t('cms.scheduling.status.failed')}</SelectItem>
            <SelectItem value="cancelled">{t('cms.scheduling.status.cancelled')}</SelectItem>
          </SelectContent>
        </Select>

        <Label htmlFor="actionFilter" className="text-xs font-medium text-muted-foreground mx-4">
          {t('cms.auditLogs.action')}
        </Label>
        <Select
          value={actionFilter}
          onValueChange={(v: string) => {
            setPage(1);
            const params = new URLSearchParams(window.location.search);
            params.set('action', v);
            window.history.replaceState({}, '', `?${params}`);
          }}
        >
          <SelectTrigger id="actionFilter">
            <SelectValue placeholder={t('cms.scheduling.status.all')} />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="">{t('cms.scheduling.status.all')}</SelectItem>
            <SelectItem value="publish">{t('cms.common.publish')}</SelectItem>
            <SelectItem value="unpublish">{t('cms.common.unpublish')}</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* Stats */}
      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-muted-foreground">{t('cms.scheduling.status.pending')}</p>
                <p className="text-2xl font-bold">{schedules.filter(s => s.status === 'pending').length}</p>
              </div>
              <Calendar className="h-6 w-6 text-muted-foreground" />
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-muted-foreground">{t('cms.scheduling.status.completed')}</p>
                <p className="text-2xl font-bold">{schedules.filter(s => s.status === 'completed').length}</p>
              </div>
              <CheckCircle className="h-6 w-6 text-green-600" />
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-muted-foreground">{t('cms.scheduling.status.failed')}</p>
                <p className="text-2xl font-bold">{schedules.filter(s => s.status === 'failed').length}</p>
              </div>
              <AlertCircle className="h-6 w-6 text-red-600" />
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-muted-foreground">{t('cms.scheduling.status.cancelled')}</p>
                <p className="text-2xl font-bold">{schedules.filter(s => s.status === 'cancelled').length}</p>
              </div>
              <Trash2 className="h-6 w-6 text-muted-foreground" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Table */}
      <Card>
        <CardContent>
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t('cms.nav.content')}</TableHead>
                  <TableHead className="text-center">{t('cms.scheduling.action')}</TableHead>
                  <TableHead className="text-center">{t('cms.scheduling.scheduledAt')}</TableHead>
                  <TableHead className="text-center">{t('cms.common.status')}</TableHead>
                  <TableHead className="text-center">{t('cms.scheduling.attempts')}</TableHead>
                  <TableHead className="text-right">{t('cms.common.actions')}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {schedules.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={6} className="text-center py-8 text-muted-foreground">
                      {t('cms.scheduler.notFound')}
                    </TableCell>
                  </TableRow>
                ) : (
                  schedules.map((schedule) => (
                    <TableRow key={schedule.id}>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <div className="flex flex-col">
                            <p className="font-medium">{schedule.content?.title || t('cms.scheduling.contentDeleted')}</p>
                            <p className="text-xs text-muted-foreground">/{schedule.content?.slug || '-'}</p>
                          </div>
                        </div>
                      </TableCell>
                      <TableCell className="text-center">
                        {getActionIcon(schedule.action)}
                        <span className="text-xs font-medium ml-1">
                          {schedule.action === 'publish' ? t('cms.scheduling.action.publish') : t('cms.scheduling.action.unpublish')}
                        </span>
                      </TableCell>
                      <TableCell className="text-center">
                        <p className="text-sm font-medium">{formatScheduledAt(schedule.scheduledAt)}</p>
                        {(schedule.recurrence as unknown as Record<string, unknown>) && (
                          <p className="text-xs text-muted-foreground">{t('cms.scheduling.recurring')}</p>
                        )}
                      </TableCell>
                      <TableCell className="text-center">
                        {getStatusBadge(schedule.status)}
                      </TableCell>
                      <TableCell className="text-center">
                        <p className="text-sm">{schedule.attempts || 0}</p>
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex items-center justify-end gap-2">
                          {schedule.status === 'failed' && (
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => retrySchedule(schedule.id)}
                              className="text-primary hover:text-primary/80"
                              title={t('cms.common.retry')}
                            >
                              <RefreshCw className="h-4 w-4" />
                            </Button>
                          )}
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => cancelSchedule(schedule.id)}
                            className="text-red-600 hover:text-red-700"
                            title={t('cms.common.cancel')}
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      {/* Pagination */}
      {Math.ceil(total / 20) > 1 && (
        <div className="flex items-center justify-center mt-6 gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => setPage(p => Math.max(1, p - 1))}
            disabled={page === 1}
          >
            {t('cms.common.previous')}
          </Button>
          <span className="text-sm text-muted-foreground">
            {t('scheduling.pageOf', { page, totalPages: Math.ceil(total / 20) })}
          </span>
          <Button
            variant="outline"
            size="sm"
            onClick={() => setPage(p => Math.min(Math.ceil(total / 20), p + 1))}
            disabled={page === Math.ceil(total / 20)}
          >
            {t('cms.common.next')}
          </Button>
        </div>
      )}
    </div>
  );
}