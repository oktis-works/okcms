import { useState } from 'react';
import { CalendarClock, RefreshCw, Trash2 } from 'lucide-react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { api } from '@/lib/api';
import { useToast } from '@/hooks/useToast';
import { useConfirm } from '@/hooks/useConfirm';
import { useTranslation } from '@/hooks/useTranslation';

interface Schedule {
  id: string;
  contentId: string;
  action: 'publish' | 'unpublish';
  scheduledAt: string;
  status: string;
  attempts: number;
  errorMessage: string | null;
  content: { id: string; title: string; slug: string; status: string } | null;
}

const statusColors: Record<string, 'default' | 'secondary' | 'destructive'> = {
  pending: 'secondary',
  processing: 'default',
  completed: 'default',
  failed: 'destructive',
  cancelled: 'secondary',
};

export function SchedulingPage() {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const { confirm } = useConfirm();
  const [status, setStatus] = useState('all');

  const { data, isLoading } = useQuery<{ data: Schedule[] }>({
    queryKey: ['scheduling'],
    queryFn: async () => {
      const params = status === 'all' ? '' : `&status=${status}`;
      const response = await api.get(`/api/v1/scheduling?limit=50${params}`);
      return response.data;
    },
  });

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ['scheduling'] });

  const cancelMutation = useMutation({
    mutationFn: (id: string) => api.delete(`/api/v1/scheduling/${id}`),
    onSuccess: () => {
      invalidate();
      toast.success(t('cms.scheduler.cancelled'));
    },
    onError: () => toast.error(t('cms.scheduler.failedToCancel')),
  });

  const retryMutation = useMutation({
    mutationFn: (id: string) => api.post(`/api/v1/scheduling/${id}/retry`),
    onSuccess: () => {
      invalidate();
      toast.success(t('cms.scheduler.requeued'));
    },
    onError: () => toast.error(t('cms.scheduler.errorRetrying')),
  });

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">{t('cms.scheduling.title')}</h1>
          <p className="text-muted-foreground">{t('cms.scheduler.description')}</p>
        </div>
        <Select value={status} onValueChange={setStatus}>
          <SelectTrigger className="w-[180px]">
            <SelectValue placeholder={t('cms.common.status')} />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">{t('cms.scheduling.status.all')}</SelectItem>
            <SelectItem value="pending">{t('cms.scheduling.status.pending')}</SelectItem>
            <SelectItem value="processing">{t('cms.scheduling.status.processing')}</SelectItem>
            <SelectItem value="completed">{t('cms.scheduling.status.completed')}</SelectItem>
            <SelectItem value="failed">{t('cms.scheduling.status.failed')}</SelectItem>
            <SelectItem value="cancelled">{t('cms.scheduling.status.cancelled')}</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <CalendarClock className="h-5 w-5" />
            {t('scheduling.count', { count: data?.data.length ?? 0 })}
          </CardTitle>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <p className="text-sm text-muted-foreground">{t('cms.common.loading')}</p>
          ) : !data || data.data.length === 0 ? (
            <p className="text-sm text-muted-foreground">{t('cms.scheduler.notFound')}</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t('cms.nav.content')}</TableHead>
                  <TableHead>{t('cms.scheduling.action')}</TableHead>
                  <TableHead>{t('cms.scheduling.scheduledAt')}</TableHead>
                  <TableHead>{t('cms.common.status')}</TableHead>
                  <TableHead className="text-right">{t('cms.common.actions')}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.data.map((schedule) => (
                  <TableRow key={schedule.id}>
                    <TableCell className="font-medium">
                      {schedule.content?.title ?? schedule.contentId}
                    </TableCell>
                    <TableCell>
                      {schedule.action === 'publish' ? t('cms.scheduling.action.publish') : t('cms.scheduling.action.unpublish')}
                    </TableCell>
                    <TableCell>{new Date(schedule.scheduledAt).toLocaleString('pt-BR')}</TableCell>
                    <TableCell>
                      <Badge variant={statusColors[schedule.status] ?? 'secondary'}>{schedule.status}</Badge>
                      {schedule.errorMessage && (
                        <span className="block text-xs text-destructive mt-1">{schedule.errorMessage}</span>
                      )}
                    </TableCell>
                    <TableCell className="text-right space-x-2">
                      {schedule.status === 'failed' && (
                        <Button variant="ghost" size="sm" onClick={() => retryMutation.mutate(schedule.id)}>
                          <RefreshCw className="h-4 w-4" />
                        </Button>
                      )}
                      {(schedule.status === 'pending' || schedule.status === 'failed') && (
                        <Button
                          variant="ghost"
                          size="sm"
                          className="text-destructive"
                          onClick={() =>
                            confirm({
                              title: t('cms.scheduling.cancelConfirm'),
                              description: t('cms.scheduling.cancelDescription'),
                              variant: 'destructive',
                              onConfirm: () => cancelMutation.mutate(schedule.id),
                            })
                          }
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
