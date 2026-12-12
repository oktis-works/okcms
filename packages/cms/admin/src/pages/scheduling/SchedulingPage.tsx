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

import { tr } from '@/lib/translate';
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
    queryKey: ['scheduling', status],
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
      toast.success(tr('Schedule cancelado'));
    },
    onError: () => toast.error(tr('Failed to cancel agendamento')),
  });

  const retryMutation = useMutation({
    mutationFn: (id: string) => api.post(`/api/v1/scheduling/${id}/retry`),
    onSuccess: () => {
      invalidate();
      toast.success(tr('Schedule requeued'));
    },
    onError: () => toast.error(tr('Error ao tentar novamente')),
  });

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Schedules</h1>
          <p className="text-muted-foreground">{tr('Scheduled publishing and unpublishing.')}</p>
        </div>
        <Select value={status} onValueChange={setStatus}>
          <SelectTrigger className="w-[180px]">
            <SelectValue placeholder={t('common.status')} />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">{t('common.selectAll')} os status</SelectItem>
            <SelectItem value="pending">{t('common.pending')}s</SelectItem>
            <SelectItem value="processing">Processando</SelectItem>
            <SelectItem value="completed">Completed</SelectItem>
            <SelectItem value="failed">Falhas</SelectItem>
            <SelectItem value="cancelled">Cancelados</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <CalendarClock className="h-5 w-5" />
            {data?.data.length ?? 0} agendamento(s)
          </CardTitle>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <p className="text-sm text-muted-foreground">{t('common.loading')}</p>
          ) : !data || data.data.length === 0 ? (
            <p className="text-sm text-muted-foreground">{tr('No agendamento encontrado.')}</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t('nav.content')}</TableHead>
                  <TableHead>Action</TableHead>
                  <TableHead>Quando</TableHead>
                  <TableHead>{t('common.status')}</TableHead>
                  <TableHead className="text-right">{t('common.actions')}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.data.map((schedule) => (
                  <TableRow key={schedule.id}>
                    <TableCell className="font-medium">
                      {schedule.content?.title ?? schedule.contentId}
                    </TableCell>
                    <TableCell>{schedule.action === 'publish' ? 'Publish' : 'Unpublish'}</TableCell>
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
                              title: 'Cancel agendamento',
                              description: 'Deseja cancel este agendamento?',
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
