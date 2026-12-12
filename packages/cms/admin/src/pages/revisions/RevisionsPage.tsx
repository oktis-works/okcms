import { useState } from 'react';
import { History, RotateCcw, X } from 'lucide-react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { api } from '@/lib/api';
import { useToast } from '@/hooks/useToast';
import { useConfirm } from '@/hooks/useConfirm';
import { useTranslation } from '@/hooks/useTranslation';

interface ContentItem {
  id: string;
  title: string;
  status: string;
  locale: string;
}

interface Revision {
  id: string;
  title: string | null;
  status: string;
  changeSummary: string | null;
  createdAt: string;
  author: { name: string | null; email: string } | null;
}

export function RevisionsPage() {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const { confirm } = useConfirm();
  const [selected, setSelected] = useState<ContentItem | null>(null);

  const { data: content = [], isLoading } = useQuery<ContentItem[]>({
    queryKey: ['content-for-revisions'],
    queryFn: async () => {
      const response = await api.get('/api/v1/content?limit=100');
      return response.data.data;
    },
  });

  const { data: revisions } = useQuery<{ data: Revision[] }>({
    queryKey: ['revisions', selected?.id],
    enabled: Boolean(selected),
    queryFn: async () => {
      const response = await api.get(`/api/v1/revisions/content/${selected!.id}/revisions?limit=50`);
      return response.data;
    },
  });

  const restoreMutation = useMutation({
    mutationFn: (revisionId: string) =>
      api.post(`/api/v1/revisions/content/${selected!.id}/revisions/${revisionId}/restore`, { revisionId }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['revisions', selected?.id] });
      queryClient.invalidateQueries({ queryKey: ['content'] });
      toast.success('Revisão restaurada');
    },
    onError: () => toast.error('Erro ao restaurar revisão'),
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Revisões</h1>
        <p className="text-muted-foreground">Histórico de alterações por conteúdo, com restauração.</p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <History className="h-5 w-5" />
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
                    <TableCell>{item.locale}</TableCell>
                    <TableCell>{item.status}</TableCell>
                    <TableCell className="text-right">
                      <Button variant="outline" size="sm" onClick={() => setSelected(item)}>
                        Ver revisões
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
          <div className="w-full max-w-3xl rounded-lg bg-background p-6 shadow-xl max-h-[85vh] overflow-y-auto">
            <div className="flex items-start justify-between mb-4">
              <div>
                <h2 className="text-lg font-semibold">Revisões de “{selected.title}”</h2>
                <p className="text-sm text-muted-foreground">As mais recentes aparecem primeiro.</p>
              </div>
              <Button variant="ghost" size="sm" onClick={() => setSelected(null)}>
                <X className="h-4 w-4" />
              </Button>
            </div>

            {!revisions || revisions.data.length === 0 ? (
              <p className="text-sm text-muted-foreground">Nenhuma revisão registrada.</p>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Quando</TableHead>
                    <TableHead>{t('common.author')}</TableHead>
                    <TableHead>Resumo</TableHead>
                    <TableHead>{t('common.status')}</TableHead>
                    <TableHead className="text-right">{t('common.actions')}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {revisions.data.map((revision) => (
                    <TableRow key={revision.id}>
                      <TableCell>{new Date(revision.createdAt).toLocaleString('pt-BR')}</TableCell>
                      <TableCell>{revision.author?.name || revision.author?.email || '—'}</TableCell>
                      <TableCell className="max-w-[220px] truncate">{revision.changeSummary ?? '—'}</TableCell>
                      <TableCell><Badge variant="secondary">{revision.status}</Badge></TableCell>
                      <TableCell className="text-right">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() =>
                            confirm({
                              title: 'Restaurar revisão',
                              description: 'O conteúdo atual será substituído por esta revisão.',
                              onConfirm: () => restoreMutation.mutate(revision.id),
                            })
                          }
                        >
                          <RotateCcw className="h-4 w-4" />
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
