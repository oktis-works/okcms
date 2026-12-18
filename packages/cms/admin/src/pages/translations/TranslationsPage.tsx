import { useState } from 'react';
import { Languages, Plus } from 'lucide-react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { api } from '@/lib/api';
import { useToast } from '@/hooks/useToast';
import { useTranslation } from '@/hooks/useTranslation';

interface ContentItem {
  id: string;
  title: string;
  slug: string;
  locale: string;
  status: string;
}

interface TranslationItem {
  id: string;
  locale: string;
  title: string;
  slug: string;
  status: string;
  translationOf: string | null;
  updatedAt: string;
}

export function TranslationsPage() {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [selected, setSelected] = useState<ContentItem | null>(null);
  const [locale, setLocale] = useState('');
  const [title, setTitle] = useState('');

  const { data: content = [], isLoading } = useQuery<ContentItem[]>({
    queryKey: ['content-for-translations'],
    queryFn: async () => {
      const response = await api.get('/api/v1/content?limit=100');
      return response.data.data;
    },
  });

  const { data: translations } = useQuery<{ data: TranslationItem[] }>({
    queryKey: ['translations', selected?.id],
    enabled: Boolean(selected),
    queryFn: async () => {
      const response = await api.get(`/api/v1/content/${selected!.id}/translations`);
      return response.data;
    },
  });

  const createMutation = useMutation({
    mutationFn: () => api.post(`/api/v1/content/${selected!.id}/translate`, {
      locale,
      title: title || undefined,
    }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['translations', selected?.id] });
      toast.success(t('cms.translations.createdAsDraft'));
      setLocale('');
      setTitle('');
    },
    onError: () => toast.error(t('cms.translations.failedToCreateCheckLocale')),
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Translations</h1>
        <p className="text-muted-foreground">{t('cms.translations.manageVersions')}</p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Languages className="h-5 w-5" />
            {t('cms.nav.content')}
          </CardTitle>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <p className="text-sm text-muted-foreground">{t('cms.common.loading')}</p>
          ) : content.length === 0 ? (
            <p className="text-sm text-muted-foreground">{t('cms.content.noResults')}.</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t('cms.common.title')}</TableHead>
                  <TableHead>Idioma</TableHead>
                  <TableHead>{t('cms.common.status')}</TableHead>
                  <TableHead className="text-right">{t('cms.common.actions')}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {content.map((item) => (
                  <TableRow key={item.id}>
                    <TableCell className="font-medium">{item.title}</TableCell>
                    <TableCell><Badge variant="secondary">{item.locale}</Badge></TableCell>
                    <TableCell>{item.status}</TableCell>
                    <TableCell className="text-right">
                      <Button variant="outline" size="sm" onClick={() => setSelected(item)}>
                        {t('cms.content.translations')}
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <Dialog open={!!selected} onOpenChange={(open) => { if (!open) setSelected(null); }}>
        {selected && (
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Translations de “{selected.title}”</DialogTitle>
            <DialogDescription>Idioma original: {selected.locale}</DialogDescription>
          </DialogHeader>

          <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Idioma</TableHead>
                  <TableHead>{t('cms.common.title')}</TableHead>
                  <TableHead>{t('cms.common.status')}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {(translations?.data ?? []).map((translation) => (
                  <TableRow key={translation.id}>
                    <TableCell><Badge variant="secondary">{translation.locale}</Badge></TableCell>
                    <TableCell>{translation.title}</TableCell>
                    <TableCell>{translation.status}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>

            <form
              className="mt-6 grid grid-cols-1 sm:grid-cols-3 gap-3 items-end"
              onSubmit={(event) => {
                event.preventDefault();
                createMutation.mutate();
              }}
            >
              <div className="space-y-2">
                <Label htmlFor="tr-locale">{t('cms.translations.language')}</Label>
                <Input
                  id="tr-locale"
                  value={locale}
                  onChange={(e) => setLocale(e.target.value)}
                  placeholder={t('cms.translations.defaultLocale')}
                  required
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="tr-title">{t('cms.common.title')} (opcional)</Label>
                <Input
                  id="tr-title"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder={t('cms.translations.leaveEmptyToCopy')}
                />
              </div>
              <Button type="submit" disabled={createMutation.isPending || !locale}>
                <Plus className="h-4 w-4 mr-2" />
                {t('cms.translations.addNew')}
              </Button>
            </form>
        </DialogContent>
        )}
      </Dialog>
    </div>
  );
}
