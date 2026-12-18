import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { useToast } from '@/hooks/useToast';
import { useTranslation } from '@/hooks/useTranslation';

export interface TranslationLocale {
  locale: string;
  localeName: string;
  nativeName: string;
  direction: 'ltr' | 'rtl';
  exists: boolean;
  content: {
    id: string;
    title: string;
    slug: string;
    locale: string;
    status: string;
    updatedAt: string;
  } | null;
}

export interface TranslationsResponse {
  data: TranslationLocale[];
  baseLocale: string;
}

export function useTranslations(contentId?: string) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const { data, isLoading, refetch } = useQuery({
    queryKey: ['translations', contentId],
    queryFn: async () => {
      const response = await api.get(`/api/v1/i18n/content/${contentId}/translations`);
      return response.data as TranslationsResponse;
    },
    enabled: !!contentId,
  });

  const createMutation = useMutation({
    mutationFn: ({ contentId, locale, copyContent, syncNonTranslatable = true }: { contentId: string; locale: string; copyContent: boolean; syncNonTranslatable?: boolean }) =>
      api.post(`/api/v1/i18n/content/${contentId}/translate`, { locale, copyContent, syncNonTranslatable }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['translations', contentId] });
      toast.success(t('cms.translations.created'));
    },
    onError: () => { toast.error(t('cms.translations.failedToCreate')); },
  });

  const updateMutation = useMutation({
    mutationFn: ({ contentId, locale, data }: { contentId: string; locale: string; data: Record<string, unknown> }) =>
      api.put(`/api/v1/i18n/content/${contentId}/translations/${locale}`, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['translations', contentId] });
      toast.success(t('cms.translations.updated'));
    },
    onError: () => { toast.error(t('cms.translations.failedToUpdate')); },
  });

  const deleteMutation = useMutation({
    mutationFn: ({ contentId, locale }: { contentId: string; locale: string }) =>
      api.delete(`/api/v1/i18n/content/${contentId}/translations/${locale}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['translations', contentId] });
      toast.success(t('cms.translations.removed'));
    },
    onError: () => { toast.error(t('cms.translations.failedToRemove')); },
  });

  return {
    translations: data?.data || [],
    baseLocale: data?.baseLocale || 'pt-BR',
    isLoading,
    refetch,
    createTranslation: createMutation.mutate,
    updateTranslation: updateMutation.mutate,
    deleteTranslation: deleteMutation.mutate,
    isCreating: createMutation.isPending,
    isUpdating: updateMutation.isPending,
    isDeleting: deleteMutation.isPending,
  };
}

export const SUPPORTED_LOCALES = [
  { code: 'pt-BR', name: 'Portuguese (Brazil)', nativeName: 'Portuguese (Brazil)', flag: '🇧🇷', direction: 'ltr' as const },
  { code: 'en', name: 'English (US)', nativeName: 'English', flag: '🇺🇸', direction: 'ltr' as const },
  { code: 'es-ES', name: 'Spanish (Spain)', nativeName: 'Español', flag: '🇪🇸', direction: 'ltr' as const },
  { code: 'fr-FR', name: 'French (France)', nativeName: 'Français', flag: '🇫🇷', direction: 'ltr' as const },
  { code: 'de-DE', name: 'German (Germany)', nativeName: 'Deutsch', flag: '🇩🇪', direction: 'ltr' as const },
  { code: 'it-IT', name: 'Italian (Italy)', nativeName: 'Italiano', flag: '🇮🇹', direction: 'ltr' as const },
  { code: 'pt-PT', name: 'Portuguese (Portugal)', nativeName: 'Portuguese (Portugal)', flag: '🇵🇹', direction: 'ltr' as const },
  { code: 'ru-RU', name: 'Russian (Russia)', nativeName: 'Русский', flag: '🇷🇺', direction: 'ltr' as const },
  { code: 'zh-CN', name: 'Chinese (Simplified)', nativeName: '中文 (简体)', flag: '🇨🇳', direction: 'ltr' as const },
  { code: 'ja-JP', name: 'Japanese (Japan)', nativeName: '日本語', flag: '🇯🇵', direction: 'ltr' as const },
  { code: 'ko-KR', name: 'Korean (Korea)', nativeName: '한국어', flag: '🇰🇷', direction: 'ltr' as const },
  { code: 'ar-SA', name: 'Arabic (Saudi Arabia)', nativeName: 'العربية', flag: '🇸🇦', direction: 'rtl' as const },
  { code: 'he-IL', name: 'Hebrew (Israel)', nativeName: 'עברית', flag: '🇮🇱', direction: 'rtl' as const },
  { code: 'fa-IR', name: 'Persian (Iran)', nativeName: 'فارسی', flag: '🇮🇷', direction: 'rtl' as const },
];
