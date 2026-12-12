import { useState } from 'react';
import { History, RotateCcw } from 'lucide-react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { api } from '@/lib/api';
import { useToast } from '@/hooks/useToast';
import { useConfirm } from '@/hooks/useConfirm';
import { useTranslation } from '@/hooks/useTranslation';

import { tr } from '@/lib/translate';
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
      toast.success(tr('Revision restaurada'));
    },
    onError: () => toast.error(tr('Failed to restore revision')),
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Revisions</h1>
        <p className="text-muted-foreground">{tr('Change history per content item, with restore.')}</p>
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
                        {tr('View revisions')}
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
        <DialogContent className="max-w-3xl">
          <DialogHeader>
            <DialogTitle>Revisions de “{selected.title}”</DialogTitle>
            <DialogDescription>{tr('As mais recentes aparecem primeiro.')}</DialogDescription>
          </DialogHeader>

          {!revisions || revisions.data.length === 0 ? (
              <p className="text-sm text-muted-foreground">{tr('No revisions recorded.')}</p>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Quando</TableHead>
                    <TableHead>{t('common.author')}</TableHead>
                    <TableHead>Excerpt</TableHead>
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
                              title: 'Restore revision',
                              description: 'O content atual será substituído por esta revision.',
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
        </DialogContent>
        )}
      </Dialog>
    </div>
  );
}
