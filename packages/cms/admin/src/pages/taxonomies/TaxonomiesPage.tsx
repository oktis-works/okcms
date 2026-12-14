import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Plus, MoreHorizontal, Edit, Trash2, Tag } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Checkbox } from '@/components/ui/checkbox';
import { Skeleton } from '@/components/ui/skeleton';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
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

interface Term {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  parentId: string | null;
  sortOrder: number;
  meta: Record<string, unknown>;
  createdAt: string;
  updatedAt: string;
  children?: Term[];
  _count?: { content: number };
}

interface TermListResponse {
  data: Term[];
}

const emptyTaxonomyForm = { name: '', slug: '', hierarchical: false };
const emptyTermForm = { name: '', slug: '', description: '', parentId: '' };

export function TaxonomiesPage() {
  const { t } = useTranslation();
  const [searchParams] = useSearchParams();
  // `/taxonomies?type=category|tag` narrows the list to one taxonomy type.
  const typeFilter = searchParams.get('type') ?? '';
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [selectedTaxonomy, setSelectedTaxonomy] = useState<string | null>(null);
  const [showCreateTaxonomy, setShowCreateTaxonomy] = useState(false);
  const [showTermModal, setShowTermModal] = useState(false);
  const [editingTerm, setEditingTerm] = useState<Term | null>(null);
  const [taxonomyForm, setTaxonomyForm] = useState(emptyTaxonomyForm);
  const [termForm, setTermForm] = useState(emptyTermForm);
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const { confirm } = useConfirm();

  const { data: taxonomiesData, isLoading: taxonomiesLoading } = useQuery({
    queryKey: ['taxonomies', page, search, typeFilter],
    queryFn: async () => {
      const params = new URLSearchParams({ page: page.toString(), limit: '20' });
      if (search) params.append('search', search);
      if (typeFilter) params.append('type', typeFilter);
      const response = await api.get(`/api/v1/taxonomies?${params}`);
      return response.data as TaxonomyListResponse;
    },
  });

  const { data: termsData } = useQuery({
    queryKey: ['terms', selectedTaxonomy],
    queryFn: async () => {
      const response = await api.get(`/api/v1/taxonomies/${selectedTaxonomy}/terms`);
      return response.data as TermListResponse;
    },
    enabled: Boolean(selectedTaxonomy),
  });

  const selectedTaxonomyData = taxonomiesData?.data.find((tax) => tax.id === selectedTaxonomy) ?? null;
  const terms = termsData?.data ?? [];

  const createTaxonomyMutation = useMutation({
    mutationFn: (data: typeof taxonomyForm) => api.post('/api/v1/taxonomies', data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['taxonomies'] });
      toast.success(t('taxonomies.created'));
      setShowCreateTaxonomy(false);
      setTaxonomyForm(emptyTaxonomyForm);
    },
    onError: () => toast.error(t('common.failedToCreate')),
  });

  const deleteTaxonomyMutation = useMutation({
    mutationFn: (id: string) => api.delete(`/api/v1/taxonomies/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['taxonomies'] });
      setSelectedTaxonomy(null);
      toast.success(t('taxonomies.deleted'));
    },
    onError: () => toast.error(t('common.failedToDelete')),
  });

  const createTermMutation = useMutation({
    mutationFn: (data: { name: string; slug: string; description?: string; parentId?: string }) =>
      api.post(`/api/v1/taxonomies/${selectedTaxonomy}/terms`, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['terms', selectedTaxonomy] });
      queryClient.invalidateQueries({ queryKey: ['taxonomies'] });
      toast.success(t('taxonomies.termCreated'));
      closeTermModal();
    },
    onError: () => toast.error(t('common.failedToCreate')),
  });

  const updateTermMutation = useMutation({
    mutationFn: ({ termId, data }: { termId: string; data: { name: string; slug: string; description?: string; parentId?: string } }) =>
      api.put(`/api/v1/taxonomies/${selectedTaxonomy}/terms/${termId}`, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['terms', selectedTaxonomy] });
      toast.success(t('taxonomies.termUpdated'));
      closeTermModal();
    },
    onError: () => toast.error(t('common.failedToUpdate')),
  });

  const deleteTermMutation = useMutation({
    mutationFn: (termId: string) => api.delete(`/api/v1/taxonomies/${selectedTaxonomy}/terms/${termId}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['terms', selectedTaxonomy] });
      queryClient.invalidateQueries({ queryKey: ['taxonomies'] });
      toast.success(t('taxonomies.termDeleted'));
    },
    onError: () => toast.error(t('common.failedToDelete')),
  });

  function openCreateTerm() {
    setEditingTerm(null);
    setTermForm(emptyTermForm);
    setShowTermModal(true);
  }

  function openEditTerm(term: Term) {
    setEditingTerm(term);
    setTermForm({
      name: term.name,
      slug: term.slug,
      description: term.description ?? '',
      parentId: term.parentId ?? '',
    });
    setShowTermModal(true);
  }

  function closeTermModal() {
    setShowTermModal(false);
    setEditingTerm(null);
    setTermForm(emptyTermForm);
  }

  const handleTaxonomySubmit = (event: React.FormEvent) => {
    event.preventDefault();
    if (taxonomyForm.name && taxonomyForm.slug) {
      createTaxonomyMutation.mutate(taxonomyForm);
    }
  };

  const handleTermSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    if (!termForm.name || !termForm.slug || !selectedTaxonomy) return;

    const payload = {
      name: termForm.name,
      slug: termForm.slug,
      description: termForm.description || undefined,
      parentId: termForm.parentId || undefined,
    };

    if (editingTerm) {
      updateTermMutation.mutate({ termId: editingTerm.id, data: payload });
    } else {
      createTermMutation.mutate(payload);
    }
  };

  const parentOptions = terms.filter((term) => term.id !== editingTerm?.id);

  return (
    <div className="container mx-auto px-4 py-6">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-3xl font-bold">{t('taxonomies.title')}</h1>
          <p className="text-muted-foreground">{t('content.categoriesAndTags')}</p>
        </div>
        <div className="flex items-center gap-2">
          <Button onClick={() => setShowCreateTaxonomy(true)} className="btn btn-primary">
            <Plus className="h-4 w-4 mr-2" />
            {t('taxonomies.addNew')}
          </Button>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-4">
        {/* Taxonomies List */}
        <Card className="lg:col-span-1">
          <CardHeader>
            <CardTitle className="flex items-center justify-between">
              <Tag className="h-5 w-5" />
              {t('taxonomies.title')} ({taxonomiesData?.pagination.total || 0})
              <Button variant="ghost" size="sm" onClick={() => setShowCreateTaxonomy(true)} aria-label={t('taxonomies.addNew')}>
                <Plus className="h-4 w-4" />
              </Button>
            </CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            <div className="p-4 border-b">
              <Input
                placeholder={t('taxonomies.searchPlaceholder')}
                value={search}
                onChange={(event) => {
                  setSearch(event.target.value);
                  setPage(1);
                }}
              />
            </div>
            <div className="divide-y">
              {taxonomiesLoading ? (
                Array.from({ length: 5 }).map((_, index) => (
                  <div key={index} className="p-4 space-y-2">
                    <Skeleton className="h-5 w-1/3" />
                    <Skeleton className="h-4 w-1/4" />
                  </div>
                ))
              ) : taxonomiesData && taxonomiesData.data.length > 0 ? (
                taxonomiesData.data.map((tax) => (
                  <button
                    key={tax.id}
                    onClick={() => setSelectedTaxonomy(tax.id)}
                    className={`w-full p-4 text-left transition-colors ${
                      selectedTaxonomy === tax.id ? 'bg-primary/5 border-l-2 border-primary' : 'hover:bg-accent'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <div className="min-w-0">
                        <p className="font-medium truncate">{tax.name}</p>
                        <p className="text-sm text-muted-foreground truncate">{tax.slug}</p>
                      </div>
                      <Badge variant="secondary">{tax._count?.terms || 0}</Badge>
                    </div>
                  </button>
                ))
              ) : (
                <p className="p-4 text-sm text-muted-foreground">{t('taxonomies.noResults')}</p>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Terms List */}
        <Card className="lg:col-span-3">
          {selectedTaxonomy ? (
            <>
              <CardHeader>
                <div className="flex items-center justify-between gap-2">
                  <CardTitle className="flex items-center gap-2">
                    <Tag className="h-5 w-5" />
                    {selectedTaxonomyData?.name ?? t('taxonomies.terms')}
                  </CardTitle>
                  <div className="flex items-center gap-2">
                    <Button
                      variant="outline"
                      onClick={() =>
                        confirm({
                          title: t('taxonomies.deleteConfirm'),
                          description: `Delete "${selectedTaxonomyData?.name ?? ''}" e todos os seus terms?`,
                          variant: 'destructive',
                          onConfirm: () => deleteTaxonomyMutation.mutate(selectedTaxonomy),
                        })
                      }
                    >
                      <Trash2 className="h-4 w-4 mr-2" />
                      {t('taxonomies.deleteConfirm')}
                    </Button>
                    <Button onClick={openCreateTerm}>
                      <Plus className="h-4 w-4 mr-2" />
                      {t('taxonomies.addTerm')}
                    </Button>
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                <div className="overflow-x-auto">
                  <Table className="w-full">
                    <TableHeader>
                      <TableRow className="border-b border-border">
                        <TableHead className="text-left p-4 font-medium text-muted-foreground">{t('taxonomies.termName')}</TableHead>
                        <TableHead className="text-left p-4 font-medium text-muted-foreground">{t('taxonomies.termSlug')}</TableHead>
                        <TableHead className="text-left p-4 font-medium text-muted-foreground hidden md:table-cell">{t('taxonomies.termParent')}</TableHead>
                        <TableHead className="text-left p-4 font-medium text-muted-foreground hidden lg:table-cell">Content</TableHead>
                        <TableHead className="text-right p-4 font-medium text-muted-foreground w-[120px]">{t('common.actions')}</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {terms.length === 0 ? (
                        <TableRow>
                          <TableCell colSpan={5} className="p-6 text-center text-sm text-muted-foreground">
                            {t('taxonomies.noTerms')}
                          </TableCell>
                        </TableRow>
                      ) : (
                        terms.map((term) => (
                          <TermRow
                            key={term.id}
                            term={term}
                            terms={terms}
                            onEdit={openEditTerm}
                            onDelete={(target) =>
                              confirm({
                                title: t('taxonomies.termDeleteConfirm'),
                                description: `Delete "${target.name}"?`,
                                variant: 'destructive',
                                onConfirm: () => deleteTermMutation.mutate(target.id),
                              })
                            }
                          />
                        ))
                      )}
                    </TableBody>
                  </Table>
                </div>
              </CardContent>
            </>
          ) : (
            <CardContent className="p-10 text-center text-muted-foreground">
              {t('taxonomies.noResults')}
            </CardContent>
          )}
        </Card>
      </div>

      {/* Taxonomy Modal */}
      <Dialog open={showCreateTaxonomy} onOpenChange={setShowCreateTaxonomy}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>{t('taxonomies.addNew')}</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleTaxonomySubmit} className="space-y-4">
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
                <Button type="button" variant="outline" onClick={() => setShowCreateTaxonomy(false)}>
                  {t('common.cancel')}
                </Button>
                <Button type="submit" disabled={createTaxonomyMutation.isPending}>
                  {createTaxonomyMutation.isPending ? 'Saving...' : 'Save'}
                </Button>
              </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Term Modal */}
      <Dialog open={showTermModal} onOpenChange={(open) => { if (!open) closeTermModal(); }}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>{editingTerm ? t('taxonomies.editTerm') : t('taxonomies.addTerm')}</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleTermSubmit} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="term-name">{t('taxonomies.termName')}</Label>
                <Input
                  id="term-name"
                  value={termForm.name}
                  onChange={(event) => setTermForm({ ...termForm, name: event.target.value })}
                  required
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="term-slug">{t('taxonomies.termSlug')}</Label>
                <Input
                  id="term-slug"
                  value={termForm.slug}
                  onChange={(event) => setTermForm({ ...termForm, slug: event.target.value })}
                  required
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="term-description">{t('taxonomies.termDescription')}</Label>
                <Input
                  id="term-description"
                  value={termForm.description}
                  onChange={(event) => setTermForm({ ...termForm, description: event.target.value })}
                />
              </div>
              <div className="space-y-2">
                <Label>{t('taxonomies.termParent')}</Label>
                <Select
                  value={termForm.parentId || 'root'}
                  onValueChange={(value) =>
                    setTermForm({ ...termForm, parentId: value === 'root' ? '' : value })
                  }
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="root">{t('taxonomies.termParent')}</SelectItem>
                    {parentOptions.map((term) => (
                      <SelectItem key={term.id} value={term.id}>
                        {term.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <Button type="button" variant="outline" onClick={closeTermModal}>
                  {t('common.cancel')}
                </Button>
                <Button type="submit" disabled={createTermMutation.isPending || updateTermMutation.isPending}>
                  {createTermMutation.isPending || updateTermMutation.isPending ? 'Saving...' : 'Save'}
                </Button>
              </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Pagination */}
      {taxonomiesData && taxonomiesData.pagination.totalPages > 1 && (
        <div className="flex items-center justify-center mt-6 gap-2">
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
    </div>
  );
}

function TermRow({
  term,
  terms,
  onEdit,
  onDelete,
}: {
  term: Term;
  terms: Term[];
  onEdit: (term: Term) => void;
  onDelete: (term: Term) => void;
}) {
  const { t } = useTranslation();
  const parent = term.parentId ? terms.find((candidate) => candidate.id === term.parentId) : null;

  return (
    <TableRow className="border-b border-border/50 hover:bg-accent/50 transition-colors">
      <TableCell className="p-4">
        <div className="font-medium">{term.name}</div>
        {term.description && (
          <div className="text-sm text-muted-foreground">{term.description}</div>
        )}
      </TableCell>
      <TableCell className="p-4"><code className="text-sm">{term.slug}</code></TableCell>
      <TableCell className="p-4 hidden md:table-cell">
        {parent ? (
          <span className="text-sm text-muted-foreground">{parent.name}</span>
        ) : (
          <span className="text-sm text-muted-foreground">—</span>
        )}
      </TableCell>
      <TableCell className="p-4 hidden lg:table-cell">
        <Badge variant="secondary">{term._count?.content || 0}</Badge>
      </TableCell>
      <TableCell className="p-4 text-right">
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="sm" className="h-8 w-8 p-0">
              <MoreHorizontal className="h-4 w-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem onClick={() => onEdit(term)}>
              <Edit className="h-4 w-4 mr-2" />
              {t('common.edit')}
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => onDelete(term)} className="text-destructive">
              <Trash2 className="h-4 w-4 mr-2" />
              {t('common.delete')}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </TableCell>
    </TableRow>
  );
}
