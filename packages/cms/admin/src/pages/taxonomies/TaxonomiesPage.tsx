import { useState } from 'react';
import { Plus, Pencil, Trash2, Tag } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Checkbox } from '@/components/ui/checkbox';
import { Skeleton } from '@/components/ui/skeleton';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Label } from '@/components/ui/label';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { useToast } from '@/hooks/useToast';
import { useConfirm } from '@/hooks/useConfirm';
import { useTranslation } from '@/hooks/useTranslation';

interface Taxonomy {
  id: string;
  name: string;
  slug: string;
  hierarchical: boolean;
  labels: Record<string, unknown>;
  meta: Record<string, unknown>;
  createdAt: string;
  updatedAt: string;
  _count?: { terms: number };
}

interface TaxonomyListResponse {
  data: Taxonomy[];
  pagination: { page: number; limit: number; total: number; totalPages: number };
}

const emptyTaxonomyForm = { name: '', slug: '', hierarchical: false };

/**
 * Taxonomy type registry. Terms are edited from each content type menu
 * (`/content/type/:typeSlug/taxonomy/:taxonomySlug`), not from this page.
 */
export function TaxonomiesPage() {
  const { t } = useTranslation();
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<Taxonomy | null>(null);
  const [taxonomyForm, setTaxonomyForm] = useState(emptyTaxonomyForm);
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const { confirm } = useConfirm();

  const { data: taxonomiesData, isLoading } = useQuery({
    queryKey: ['taxonomies', page, search],
    queryFn: async () => {
      const params = new URLSearchParams({ page: page.toString(), limit: '20' });
      if (search) params.append('search', search);
      const response = await api.get(`/api/v1/taxonomies?${params}`);
      return response.data as TaxonomyListResponse;
    },
  });

  const saveMutation = useMutation({
    mutationFn: (data: typeof taxonomyForm) =>
      editing
        ? api.put(`/api/v1/taxonomies/${editing.id}`, data)
        : api.post('/api/v1/taxonomies', data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['taxonomies'] });
      queryClient.invalidateQueries({ queryKey: ['content-types-list'] });
      toast.success(editing ? t('taxonomies.updated') : t('taxonomies.created'));
      closeForm();
    },
    onError: () => toast.error(editing ? t('common.failedToUpdate') : t('common.failedToCreate')),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => api.delete(`/api/v1/taxonomies/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['taxonomies'] });
      queryClient.invalidateQueries({ queryKey: ['content-types-list'] });
      toast.success(t('taxonomies.deleted'));
    },
    onError: () => toast.error(t('common.failedToDelete')),
  });

  function openCreate() {
    setEditing(null);
    setTaxonomyForm(emptyTaxonomyForm);
    setShowForm(true);
  }

  function openEdit(taxonomy: Taxonomy) {
    setEditing(taxonomy);
    setTaxonomyForm({
      name: taxonomy.name,
      slug: taxonomy.slug,
      hierarchical: taxonomy.hierarchical,
    });
    setShowForm(true);
  }

  function closeForm() {
    setShowForm(false);
    setEditing(null);
    setTaxonomyForm(emptyTaxonomyForm);
  }

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    if (taxonomyForm.name && taxonomyForm.slug) {
      saveMutation.mutate(taxonomyForm);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Tag className="h-6 w-6 text-primary" />
          <div>
            <h1 className="text-2xl font-bold">{t('taxonomies.typesTitle')}</h1>
            <p className="text-muted-foreground">{t('taxonomies.typesDescription')}</p>
          </div>
        </div>
        <Button onClick={openCreate}>
          <Plus className="h-4 w-4 mr-2" />
          {t('taxonomies.addNew')}
        </Button>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>{taxonomiesData?.pagination.total ?? 0} {t('taxonomies.title')}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <Input
            placeholder={t('taxonomies.searchPlaceholder')}
            value={search}
            onChange={(event) => {
              setSearch(event.target.value);
              setPage(1);
            }}
            className="max-w-sm"
          />

          {isLoading ? (
            <div className="space-y-2">
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
            </div>
          ) : (taxonomiesData?.data.length ?? 0) === 0 ? (
            <p className="p-4 text-sm text-muted-foreground">{t('taxonomies.noResults')}</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t('taxonomies.name')}</TableHead>
                  <TableHead>{t('taxonomies.slug')}</TableHead>
                  <TableHead>{t('taxonomies.hierarchical')}</TableHead>
                  <TableHead>{t('taxonomies.terms')}</TableHead>
                  <TableHead className="text-right">{t('common.actions')}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {taxonomiesData?.data.map((taxonomy) => (
                  <TableRow key={taxonomy.id}>
                    <TableCell className="font-medium">{taxonomy.name}</TableCell>
                    <TableCell><code className="text-xs">{taxonomy.slug}</code></TableCell>
                    <TableCell>
                      <Badge variant={taxonomy.hierarchical ? 'default' : 'secondary'}>
                        {taxonomy.hierarchical ? t('common.yes') : t('common.no')}
                      </Badge>
                    </TableCell>
                    <TableCell>{taxonomy._count?.terms ?? 0}</TableCell>
                    <TableCell className="text-right space-x-2">
                      <Button variant="ghost" size="sm" onClick={() => openEdit(taxonomy)}>
                        <Pencil className="h-4 w-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        className="text-destructive"
                        onClick={() =>
                          confirm({
                            title: t('taxonomies.deleteConfirm'),
                            description: t('taxonomies.deleteConfirmation', { name: taxonomy.name }),
                            variant: 'destructive',
                            onConfirm: () => deleteMutation.mutate(taxonomy.id),
                          })
                        }
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}

          {taxonomiesData && taxonomiesData.pagination.totalPages > 1 && (
            <div className="flex items-center justify-center gap-2 pt-2">
              <Button variant="outline" size="sm" onClick={() => setPage((p) => Math.max(1, p - 1))} disabled={page === 1}>
                {t('common.previous')}
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setPage((p) => Math.min(taxonomiesData.pagination.totalPages, p + 1))}
                disabled={page === taxonomiesData.pagination.totalPages}
              >
                {t('common.next')}
              </Button>
            </div>
          )}
        </CardContent>
      </Card>

      <Dialog open={showForm} onOpenChange={(open) => { if (!open) closeForm(); }}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>{editing ? t('taxonomies.edit') : t('taxonomies.addNew')}</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="tax-name">{t('taxonomies.name')}</Label>
              <Input
                id="tax-name"
                value={taxonomyForm.name}
                onChange={(event) => setTaxonomyForm({ ...taxonomyForm, name: event.target.value })}
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="tax-slug">{t('taxonomies.slug')}</Label>
              <Input
                id="tax-slug"
                value={taxonomyForm.slug}
                onChange={(event) => setTaxonomyForm({ ...taxonomyForm, slug: event.target.value })}
                required
              />
            </div>
            <label className="flex items-center gap-2 text-sm">
              <Checkbox
                checked={taxonomyForm.hierarchical}
                onCheckedChange={(checked) => setTaxonomyForm({ ...taxonomyForm, hierarchical: checked === true })}
              />
              {t('taxonomies.hierarchical')}
            </label>
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" onClick={closeForm}>
                {t('common.cancel')}
              </Button>
              <Button type="submit" disabled={saveMutation.isPending}>
                {saveMutation.isPending ? t('common.saving') : t('common.save')}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
