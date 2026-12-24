import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { useToast } from '@/hooks/useToast';
import { useTranslation } from '@/hooks/useTranslation';

export interface ScheduleConfig {
  mode: 'single' | 'range' | 'recurring';
  publishAt?: string;
  unpublishAt?: string;
  recurrence?: {
    frequency?: 'daily' | 'weekly' | 'monthly';
    interval?: number;
    daysOfWeek?: number[];
    dayOfMonth?: number;
    endDate?: string;
    maxOccurrences?: number;
  };
}

export interface ScheduledAction {
  id: string;
  contentId: string;
  action: 'publish' | 'unpublish';
  scheduledAt: string;
  recurrence: ScheduleConfig['recurrence'] | null;
  status: 'pending' | 'processing' | 'completed' | 'failed' | 'cancelled';
  attempts: number;
  lastAttemptAt: string | null;
  errorMessage: string | null;
  createdAt: string;
  updatedAt: string;
  content?: {
    id: string;
    title: string;
    slug: string;
    status: string;
  };
}

export interface SchedulingStats {
  total: {
    pending: number;
    processing: number;
    completed: number;
    failed: number;
    cancelled: number;
    overdue: number;
  };
  byAction: Record<string, number>;
}

export function useScheduling(contentId?: string) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const { data: schedules, isLoading, refetch } = useQuery({
    queryKey: ['scheduling', contentId],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (contentId) params.append('contentId', contentId);
      const response = await api.get(`/api/v1/scheduling?${params}`);
      // A API retorna { data: ScheduledAction[], pagination: {...} }; extrai o array.
      return response.data.data as ScheduledAction[];
    },
    enabled: !!contentId,
  });

  const { data: stats } = useQuery({
    queryKey: ['scheduling-stats'],
    queryFn: async () => {
      const response = await api.get('/api/v1/scheduling/stats/overview');
      return response.data as SchedulingStats;
    },
  });

  const createMutation = useMutation({
    mutationFn: (data: { contentId: string } & Omit<ScheduledAction, 'id' | 'status' | 'attempts' | 'lastAttemptAt' | 'errorMessage' | 'createdAt' | 'updatedAt' | 'content'>) =>
      api.post('/api/v1/scheduling', data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['scheduling', contentId] });
      queryClient.invalidateQueries({ queryKey: ['scheduling-stats'] });
      toast.success(t('cms.scheduler.created'));
    },
    onError: () => { toast.error(t('cms.scheduler.failedToCreate')); },
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, data }: { id: string; data: Partial<ScheduledAction> }) =>
      api.put(`/api/v1/scheduling/${id}`, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['scheduling', contentId] });
      queryClient.invalidateQueries({ queryKey: ['scheduling-stats'] });
      toast.success(t('cms.scheduler.updated'));
    },
    onError: () => { toast.error(t('cms.scheduler.failedToUpdate')); },
  });

  const cancelMutation = useMutation({
    mutationFn: (id: string) => api.delete(`/api/v1/scheduling/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['scheduling', contentId] });
      queryClient.invalidateQueries({ queryKey: ['scheduling-stats'] });
      toast.success(t('cms.scheduler.cancelled'));
    },
    onError: () => { toast.error(t('cms.scheduler.failedToCancel')); },
  });

  const retryMutation = useMutation({
    mutationFn: (id: string) => api.post(`/api/v1/scheduling/${id}/retry`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['scheduling', contentId] });
      queryClient.invalidateQueries({ queryKey: ['scheduling-stats'] });
      toast.success(t('cms.scheduler.queued'));
    },
    onError: () => { toast.error(t('cms.scheduler.failedToResend')); },
  });

  const createSchedule = (config: ScheduleConfig, contentId: string) => {
    const baseData = {
      contentId,
      action: 'publish' as const,
      scheduledAt: config.publishAt!,
      recurrence: config.recurrence || null,
    };

    if (config.mode === 'single') {
      createMutation.mutate(baseData);
    } else if (config.mode === 'range') {
      createMutation.mutate(baseData);
      if (config.unpublishAt) {
        createMutation.mutate({
          ...baseData,
          action: 'unpublish',
          scheduledAt: config.unpublishAt,
        });
      }
    } else if (config.mode === 'recurring' && config.recurrence) {
      // For recurring, we create multiple schedules via the API
      // The backend handles recurrence expansion
      createMutation.mutate({
        ...baseData,
        recurrence: config.recurrence,
      });
    }
  };

  return {
    schedules: schedules || [],
    stats,
    isLoading,
    refetch,
    createSchedule,
    updateSchedule: updateMutation.mutate,
    cancelSchedule: cancelMutation.mutate,
    retrySchedule: retryMutation.mutate,
    isCreating: createMutation.isPending,
    isUpdating: updateMutation.isPending,
    isCancelling: cancelMutation.isPending,
    isRetrying: retryMutation.isPending,
  };
}

export function useSchedulingStats() {
  const { data: stats, isLoading } = useQuery({
    queryKey: ['scheduling-stats'],
    queryFn: async () => {
      const response = await api.get('/api/v1/scheduling/stats/overview');
      return response.data as SchedulingStats;
    },
  });
  return { stats: stats || { total: { pending: 0, processing: 0, completed: 0, failed: 0, cancelled: 0, overdue: 0 }, byAction: {} }, isLoading };
}
