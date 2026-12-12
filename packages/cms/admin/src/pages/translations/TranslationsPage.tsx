import { useState } from 'react';
import { Languages, Plus, X } from 'lucide-react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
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
      toast.success('Tradução criada como rascunho');
      setLocale('');
      setTitle('');
    },
    onError: () => toast.error('Erro ao criar tradução (verifique se o idioma já existe)'),
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Traduções</h1>
        <p className="text-muted-foreground">Gerencie as versões do mesmo conteúdo em outros idiomas.</p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Languages className="h-5 w-5" />
            {t('nav.content')}
          </CardTitle>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <p className="text-sm text-muted-foreground">{t('common.loading')}</p>
          ) : content.length === 0 ? (
            <p className="text-sm text-muted-foreground">{t('content.noResults')}.</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t('common.title')}</TableHead>
                  <TableHead>Idioma</TableHead>
                  <TableHead>{t('common.status')}</TableHead>
                  <TableHead className="text-right">{t('common.actions')}</TableHead>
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
                        Traduções
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {selected && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-2xl rounded-lg bg-background p-6 shadow-xl">
            <div className="flex items-start justify-between mb-4">
              <div>
                <h2 className="text-lg font-semibold">Traduções de “{selected.title}”</h2>
                <p className="text-sm text-muted-foreground">Idioma original: {selected.locale}</p>
              </div>
              <Button variant="ghost" size="sm" onClick={() => setSelected(null)}>
                <X className="h-4 w-4" />
              </Button>
            </div>

            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Idioma</TableHead>
                  <TableHead>{t('common.title')}</TableHead>
                  <TableHead>{t('common.status')}</TableHead>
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
                <Label htmlFor="tr-locale">Idioma (ex.: en, es)</Label>
                <Input
                  id="tr-locale"
                  value={locale}
                  onChange={(e) => setLocale(e.target.value)}
                  placeholder="en"
                  required
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="tr-title">{t('common.title')} (opcional)</Label>
                <Input
                  id="tr-title"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Deixe vazio para copiar o original"
                />
              </div>
              <Button type="submit" disabled={createMutation.isPending || !locale}>
                <Plus className="h-4 w-4 mr-2" />
                Nova tradução
              </Button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
