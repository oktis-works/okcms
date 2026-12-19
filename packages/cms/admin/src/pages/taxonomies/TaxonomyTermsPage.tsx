import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Plus, MoreHorizontal, Edit, Trash2, Tag } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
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
import { useContentType, pluralLabelOf } from '@/hooks/useContentTypes';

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
  _count?: { content: number };
}

interface TermListResponse {
  data: Term[];
}

const emptyTermForm = { name: '', slug: '', description: '', parentId: '' };

/**
 * Terms of one taxonomy, opened from a content type menu.
 * The URL keeps both ids, so the page is bookmarkable and the sidebar can
 * highlight the exact taxonomy link.
 */
export function TaxonomyTermsPage() {
  const { t } = useTranslation();
  const { typeSlug = '', taxonomySlug = '' } = useParams();
  const { type, isLoading: isLoadingType } = useContentType(typeSlug);
  const taxonomy = type?.taxonomies.find((candidate) => candidate.slug === taxonomySlug);
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const { confirm } = useConfirm();

  const [showTermModal, setShowTermModal] = useState(false);
  const [editingTerm, setEditingTerm] = useState<Term | null>(null);
  const [termForm, setTermForm] = useState(emptyTermForm);

  const { data: termsData, isLoading: isLoadingTerms } = useQuery({
    queryKey: ['terms', taxonomy?.id],
    queryFn: async () => {
      const response = await api.get(`/api/v1/taxonomies/${taxonomy?.id}/terms?limit=100`);
      return response.data as TermListResponse;
    },
    enabled: Boolean(taxonomy?.id),
  });

  const terms = termsData?.data ?? [];

  const createTermMutation = useMutation({
    mutationFn: (data: { name: string; slug: string; description?: string; parentId?: string }) =>
      api.post(`/api/v1/taxonomies/${taxonomy?.id}/terms`, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['terms', taxonomy?.id] });
      toast.success(t('cms.taxonomies.termCreated'));
      closeTermModal();
    },
    onError: () => toast.error(t('cms.common.failedToCreate')),
  });

  const updateTermMutation = useMutation({
    mutationFn: ({ termId, data }: { termId: string; data: { name: string; slug: string; description?: string; parentId?: string } }) =>
      api.put(`/api/v1/taxonomies/${taxonomy?.id}/terms/${termId}`, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['terms', taxonomy?.id] });
      toast.success(t('cms.taxonomies.termUpdated'));
      closeTermModal();
    },
    onError: () => toast.error(t('cms.common.failedToUpdate')),
  });

  const deleteTermMutation = useMutation({
    mutationFn: (termId: string) => api.delete(`/api/v1/taxonomies/${taxonomy?.id}/terms/${termId}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['terms', taxonomy?.id] });
      toast.success(t('cms.taxonomies.termDeleted'));
    },
    onError: () => toast.error(t('cms.common.failedToDelete')),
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

  const handleTermSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    if (!termForm.name || !termForm.slug || !taxonomy) return;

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

  if (isLoadingType) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-8 w-1/3" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  if (!type || !taxonomy) {
    return (
      <Card>
        <CardContent className="p-8 text-center space-y-4">
          <Tag className="h-10 w-10 mx-auto text-muted-foreground" />
          <p className="text-muted-foreground">{t('cms.taxonomies.notFound')}</p>
          <Button asChild>
            <Link to={type ? `/content/type/${type.slug}` : '/'}>{t('cms.common.back')}</Link>
          </Button>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      <Link
        to={`/content/type/${type.slug}`}
        className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="h-4 w-4" />
        {pluralLabelOf(type)}
      </Link>

      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Tag className="h-6 w-6 text-primary" />
          <div>
            <h1 className="text-2xl font-bold">{taxonomy.name}</h1>
            <p className="text-muted-foreground">
              {t('taxonomies.termsOf', { name: pluralLabelOf(type) })}
            </p>
          </div>
          <Badge variant="secondary">{taxonomy.slug}</Badge>
        </div>
        <Button onClick={openCreateTerm}>
          <Plus className="h-4 w-4 mr-2" />
          {t('cms.taxonomies.addTerm')}
        </Button>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>{t('cms.taxonomies.terms')}</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <Table className="w-full">
              <TableHeader>
                <TableRow className="border-b border-border">
                  <TableHead className="text-left p-4 font-medium text-muted-foreground">{t('cms.taxonomies.termName')}</TableHead>
                  <TableHead className="text-left p-4 font-medium text-muted-foreground">{t('cms.taxonomies.termSlug')}</TableHead>
                  {taxonomy.hierarchical && (
                    <TableHead className="text-left p-4 font-medium text-muted-foreground hidden md:table-cell">{t('cms.taxonomies.termParent')}</TableHead>
                  )}
                  <TableHead className="text-left p-4 font-medium text-muted-foreground hidden lg:table-cell">{t('cms.content.title')}</TableHead>
                  <TableHead className="text-right p-4 font-medium text-muted-foreground w-[120px]">{t('cms.common.actions')}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {isLoadingTerms ? (
                  <TableRow>
                    <TableCell colSpan={5} className="p-6 text-sm text-muted-foreground">
                      {t('cms.common.loading')}
                    </TableCell>
                  </TableRow>
                ) : terms.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={5} className="p-6 text-center text-sm text-muted-foreground">
                      {t('cms.taxonomies.noTerms')}
                    </TableCell>
                  </TableRow>
                ) : (
                  terms.map((term) => (
                    <TermRow
                      key={term.id}
                      term={term}
                      terms={terms}
                      showParent={taxonomy.hierarchical}
                      onEdit={openEditTerm}
                      onDelete={(target) =>
                        confirm({
                          title: t('cms.taxonomies.termDeleteConfirm'),
                          description: t('taxonomies.termDeleteConfirmation', { name: target.name }),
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
      </Card>

      <Dialog open={showTermModal} onOpenChange={(open) => { if (!open) closeTermModal(); }}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>{editingTerm ? t('cms.taxonomies.editTerm') : t('cms.taxonomies.addTerm')}</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleTermSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="term-name">{t('cms.taxonomies.termName')}</Label>
              <Input
                id="term-name"
                value={termForm.name}
                onChange={(event) => setTermForm({ ...termForm, name: event.target.value })}
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="term-slug">{t('cms.taxonomies.termSlug')}</Label>
              <Input
                id="term-slug"
                value={termForm.slug}
                onChange={(event) => setTermForm({ ...termForm, slug: event.target.value })}
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="term-description">{t('cms.taxonomies.termDescription')}</Label>
              <Input
                id="term-description"
                value={termForm.description}
                onChange={(event) => setTermForm({ ...termForm, description: event.target.value })}
              />
            </div>
            {taxonomy.hierarchical && (
              <div className="space-y-2">
                <Label>{t('cms.taxonomies.termParent')}</Label>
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
                    <SelectItem value="root">{t('cms.taxonomies.termParent')}</SelectItem>
                    {parentOptions.map((term) => (
                      <SelectItem key={term.id} value={term.id}>
                        {term.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" onClick={closeTermModal}>
                {t('cms.common.cancel')}
              </Button>
              <Button type="submit" disabled={createTermMutation.isPending || updateTermMutation.isPending}>
                {createTermMutation.isPending || updateTermMutation.isPending ? t('cms.common.saving') : t('cms.common.save')}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function TermRow({
  term,
  terms,
  showParent,
  onEdit,
  onDelete,
}: {
  term: Term;
  terms: Term[];
  showParent: boolean;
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
      {showParent && (
        <TableCell className="p-4 hidden md:table-cell">
          <span className="text-sm text-muted-foreground">{parent ? parent.name : '—'}</span>
        </TableCell>
      )}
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
              {t('cms.common.edit')}
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => onDelete(term)} className="text-destructive">
              <Trash2 className="h-4 w-4 mr-2" />
              {t('cms.common.delete')}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </TableCell>
    </TableRow>
  );
}
