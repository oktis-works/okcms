import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { useToast } from '@/hooks/useToast';
import { useTranslation } from '@/hooks/useTranslation';

export interface PreviewToken {
  id: string;
  token: string;
  contentId: string;
  themeId: string | null;
  userId: string;
  type: 'preview' | 'draft';
  expiresAt: string;
  usedAt: string | null;
  isMultiUse: boolean;
  createdAt: string;
  url: string;
}

export function usePreview(contentId?: string) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const { data: tokens, isLoading, refetch } = useQuery({
    queryKey: ['preview-tokens', contentId],
    queryFn: async () => {
      const response = await api.get(`/api/v1/content/${contentId}/preview-tokens`);
      return response.data as PreviewToken[];
    },
    enabled: !!contentId,
  });

  const createMutation = useMutation({
    mutationFn: ({ contentId, ttlMinutes, isMultiUse }: { contentId: string; ttlMinutes?: number; isMultiUse?: boolean }) =>
      api.post(`/api/v1/content/${contentId}/preview-token`, { ttlMinutes, isMultiUse }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['preview-tokens', contentId] });
      toast.success(t('cms.preview.tokenGenerated'));
    },
    onError: () => toast.error(t('cms.preview.failedToGenerate')),
  });

  const revokeMutation = useMutation({
    // The endpoint lives under `/content`; a top-level `/preview-tokens` path 404s.
    mutationFn: (tokenId: string) => api.delete(`/api/v1/content/preview-tokens/${tokenId}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['preview-tokens', contentId] });
      toast.success(t('cms.preview.tokenRevoked'));
    },
    onError: () => toast.error(t('cms.preview.failedToRevoke')),
  });

  return {
    tokens: tokens || [],
    isLoading,
    refetch,
    createToken: createMutation.mutate,
    revokeToken: revokeMutation.mutate,
    isCreating: createMutation.isPending,
    isRevoking: revokeMutation.isPending,
  };
}
