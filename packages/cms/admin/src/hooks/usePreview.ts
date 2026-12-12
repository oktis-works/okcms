import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { useToast } from '@/hooks/useToast';

import { tr } from '@/lib/translate';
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
      toast.success(tr('Token de preview gerado'));
    },
    onError: () => toast.error(tr('Failed to generate token de preview')),
  });

  const revokeMutation = useMutation({
    mutationFn: (tokenId: string) => api.delete(`/api/v1/preview-tokens/${tokenId}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['preview-tokens', contentId] });
      toast.success(tr('Token revogado'));
    },
    onError: () => toast.error(tr('Failed to revoke token')),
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