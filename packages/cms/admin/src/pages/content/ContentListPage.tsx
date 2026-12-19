import { useEffect, useState } from 'react';
import { Plus, Search, Filter, MoreHorizontal, Edit, Trash2, Eye, Copy, Flag, FileText } from 'lucide-react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Checkbox } from '@/components/ui/checkbox';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { useToast } from '@/hooks/useToast';
import { useTranslation } from '@/hooks/useTranslation';
import { useContentType, pluralLabelOf, singularLabelOf } from '@/hooks/useContentTypes';
import { formatDate } from '@/lib/utils';

interface Content {
  id: string;
  title: string;
  slug: string;
  status: 'DRAFT' | 'PUBLISHED' | 'TRASHED' | 'PENDING';
  contentType: { name: string; slug: string };
  author: { name: string | null };
  publishedAt: string | null;
  updatedAt: string;
}

interface ContentListResponse {
  data: Content[];
  pagination: { page: number; limit: number; total: number; totalPages: number };
}

export function ContentListPage() {
  const { t } = useTranslation();
  const { typeSlug = '' } = useParams();
  const { type, isLoading: isLoadingType } = useContentType(typeSlug);
  const [searchParams] = useSearchParams();
  const querySearch = searchParams.get('search') ?? '';
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState(querySearch);
  const [status, setStatus] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const queryClient = useQueryClient();
  const { toast } = useToast();

  useEffect(() => {
    setSearch(querySearch);
    setPage(1);
  }, [querySearch]);

  // A different type means a different list.
  useEffect(() => {
    setPage(1);
    setSearch('');
    setStatus('');
    setDateFrom('');
    setDateTo('');
  }, [typeSlug]);

  const { data, isLoading } = useQuery({
    queryKey: ['content', type?.id, page, search, status, dateFrom, dateTo],
    queryFn: async () => {
      const params = new URLSearchParams({ page: page.toString(), limit: '20' });
      if (search) params.append('search', search);
      if (status) params.append('status', status);
      if (dateFrom) params.append('dateFrom', `${dateFrom}T00:00:00.000Z`);
      if (dateTo) params.append('dateTo', `${dateTo}T23:59:59.999Z`);
      if (type?.id) params.append('contentType', type.id);
      const response = await api.get(`/api/v1/content?${params}`);
      return response.data as ContentListResponse;
    },
    enabled: Boolean(type?.id),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => api.delete(`/api/v1/content/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['content'] });
      toast.success(t('cms.content.movedToTrash'));
    },
    onError: () => toast.error(t('cms.toast.error')),
  });

  const publishMutation = useMutation({
    mutationFn: (id: string) => api.post(`/api/v1/content/${id}/publish`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['content'] });
      toast.success(t('cms.toast.published'));
    },
    onError: () => toast.error(t('cms.toast.error')),
  });

  const unpublishMutation = useMutation({
    mutationFn: (id: string) => api.post(`/api/v1/content/${id}/unpublish`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['content'] });
      toast.success(t('cms.toast.unpublished'));
    },
    onError: () => toast.error(t('cms.toast.error')),
  });

  const bulkMutation = useMutation({
    mutationFn: ({ ids, action }: { ids: string[]; action: 'publish' | 'draft' | 'trash' }) =>
      api.patch('/api/v1/content/bulk', { ids, action }),
    onSuccess: () => {
      setSelectedIds([]);
      queryClient.invalidateQueries({ queryKey: ['content'] });
      toast.success(t('cms.common.success'));
    },
    onError: () => toast.error(t('cms.toast.error')),
  });

  const allVisibleSelected = Boolean(data?.data.length) && data!.data.every((item) => selectedIds.includes(item.id));
  const toggleSelected = (id: string, checked: boolean) => {
    setSelectedIds((current) => checked ? [...new Set([...current, id])] : current.filter((item) => item !== id));
  };

  const statusStyles: Record<string, string> = {
    PUBLISHED: 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400',
    DRAFT: 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-400',
    TRASHED: 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400',
    PENDING: 'bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-400',
  };

  if (isLoadingType) {
    return (
      <div className="flex items-center justify-center p-12">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
      </div>
    );
  }

  if (!type) {
    return (
      <div className="container mx-auto px-4 py-6">
        <Card>
          <CardContent className="p-8 text-center space-y-4">
            <FileText className="h-10 w-10 mx-auto text-muted-foreground" />
            <p className="text-muted-foreground">{t('cms.content.typeNotFound')}</p>
            <Button asChild>
              <Link to="/content-types/new">{t('cms.nav.contentTypeNew')}</Link>
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  const typeBase = `/content/type/${type.slug}`;

  return (
    <div className="container mx-auto px-4 py-6">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-3xl font-bold">{pluralLabelOf(type)}</h1>
          <p className="text-muted-foreground">{singletonDescription(type.singleton, t)}</p>
        </div>
        {!type.singleton && (
          <Button asChild>
            <Link to={`${typeBase}/new`}>
              <Plus className="h-4 w-4 mr-2" />
              {t('sidebar.newOf', { name: singularLabelOf(type) })}
            </Link>
          </Button>
        )}
      </div>

      {/* Filters */}
      <Card className="mb-6">
        <CardContent className="pt-4">
          <div className="flex flex-wrap gap-4">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder={t('cms.content.searchPlaceholder')}
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && setPage(1)}
                className="pl-10"
              />
            </div>
            <Select value={status} onValueChange={(value) => { setStatus(value); setPage(1); }}>
              <SelectTrigger className="w-[180px]">
                <SelectValue placeholder={t('cms.common.status')} />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="">{t('cms.common.selectAll')}</SelectItem>
                <SelectItem value="PUBLISHED">{t('cms.common.published')}</SelectItem>
                <SelectItem value="DRAFT">{t('cms.common.draft')}</SelectItem>
                <SelectItem value="TRASHED">{t('cms.common.trashed')}</SelectItem>
                <SelectItem value="PENDING">{t('cms.common.pending')}</SelectItem>
              </SelectContent>
            </Select>
            <Input type="date" value={dateFrom} onChange={(e) => { setDateFrom(e.target.value); setPage(1); }} aria-label={t('cms.common.fromDate')} className="w-[160px]" />
            <Input type="date" value={dateTo} onChange={(e) => { setDateTo(e.target.value); setPage(1); }} aria-label={t('cms.common.toDate')} className="w-[160px]" />
            <Button variant="outline" onClick={() => { setSearch(''); setStatus(''); setDateFrom(''); setDateTo(''); setPage(1); }}>
              <Filter className="h-4 w-4 mr-2" />
              {t('cms.common.clear')}
            </Button>
          </div>
        </CardContent>
      </Card>

      {selectedIds.length > 0 && (
        <Card className="mb-6">
          <CardContent className="py-3 flex flex-wrap items-center gap-2">
            <span className="text-sm text-muted-foreground">{t('cms.content.bulkActions')}: {selectedIds.length}</span>
            <Button size="sm" onClick={() => bulkMutation.mutate({ ids: selectedIds, action: 'publish' })} disabled={bulkMutation.isPending}>{t('cms.common.publish')}</Button>
            <Button size="sm" variant="outline" onClick={() => bulkMutation.mutate({ ids: selectedIds, action: 'draft' })} disabled={bulkMutation.isPending}>{t('cms.common.draft')}</Button>
            <Button size="sm" variant="destructive" onClick={() => bulkMutation.mutate({ ids: selectedIds, action: 'trash' })} disabled={bulkMutation.isPending}>{t('cms.content.moveToTrash')}</Button>
            <Button size="sm" variant="ghost" onClick={() => setSelectedIds([])}>{t('cms.common.clear')}</Button>
          </CardContent>
        </Card>
      )}

      {/* Content Table */}
      <Card>
        <CardContent className="p-0">
          {isLoading ? (
            <div className="p-8 text-center">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto" />
              <p className="mt-4 text-muted-foreground">{t('cms.common.loading')}</p>
            </div>
          ) : (
            <>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-[50px]"><Checkbox checked={allVisibleSelected} onCheckedChange={(checked) => data?.data.forEach((item) => toggleSelected(item.id, checked === true))} aria-label={t('cms.common.selectAll')} /></TableHead>
                    <TableHead className="w-[50px]">{t('cms.common.number')}</TableHead>
                    <TableHead>{t('cms.common.title')}</TableHead>
                    <TableHead className="hidden lg:table-cell">{t('cms.common.author')}</TableHead>
                    <TableHead>{t('cms.common.status')}</TableHead>
                    <TableHead className="hidden md:table-cell">{t('cms.common.publishedAt')}</TableHead>
                    <TableHead className="w-[120px]">{t('cms.common.actions')}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {data?.data.length === 0 && (
                    <TableRow>
                      <TableCell colSpan={6} className="p-8 text-center text-muted-foreground">
                        {t('content.noItems', { name: pluralLabelOf(type) })}
                      </TableCell>
                    </TableRow>
                  )}
                  {data?.data.map((item, index) => (
                    <TableRow key={item.id}>
                      <TableCell className="text-muted-foreground">
                        <Checkbox checked={selectedIds.includes(item.id)} onCheckedChange={(checked) => toggleSelected(item.id, checked === true)} aria-label={item.title} />
                      </TableCell>
                      <TableCell className="text-muted-foreground">
                        {(page - 1) * 20 + index + 1}
                      </TableCell>
                      <TableCell className="font-medium max-w-[300px] truncate">{item.title}</TableCell>
                      <TableCell className="hidden lg:table-cell">{item.author?.name || '—'}</TableCell>
                      <TableCell>
                        <Badge className={statusStyles[item.status]}>
                          {item.status === 'PUBLISHED' ? t('cms.common.published') : item.status === 'DRAFT' ? t('cms.common.draft') : item.status === 'TRASHED' ? t('cms.common.trashed') : t('cms.common.pending')}
                        </Badge>
                      </TableCell>
                      <TableCell className="hidden md:table-cell text-muted-foreground">
                        {item.publishedAt ? formatDate(item.publishedAt) : formatDate(item.updatedAt)}
                      </TableCell>
                      <TableCell>
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="ghost" className="h-8 w-8 p-0">
                              <MoreHorizontal className="h-4 w-4" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuItem asChild>
                              <Link to={`/content/edit/${item.id}`}>
                                <Edit className="h-4 w-4 mr-2" />
                                {t('cms.common.edit')}
                              </Link>
                            </DropdownMenuItem>
                            <DropdownMenuItem asChild>
                              <Link to={`/${item.contentType.slug}/${item.slug}`} target="_blank">
                                <Eye className="h-4 w-4 mr-2" />
                                {t('cms.common.preview')}
                              </Link>
                            </DropdownMenuItem>
                            <DropdownMenuItem asChild>
                              <a href="#" onClick={(e) => { e.preventDefault(); navigator.clipboard.writeText(item.slug); toast.success(t('cms.toast.copied')); }}>
                                <Copy className="h-4 w-4 mr-2" />
                                {t('cms.common.copy')}
                              </a>
                            </DropdownMenuItem>
                            {item.status === 'PUBLISHED' ? (
                              <DropdownMenuItem onClick={() => unpublishMutation.mutate(item.id)} disabled={unpublishMutation.isPending}>
                                <Flag className="h-4 w-4 mr-2" />
                                {t('cms.common.unpublish')}
                              </DropdownMenuItem>
                            ) : item.status === 'DRAFT' ? (
                              <DropdownMenuItem onClick={() => publishMutation.mutate(item.id)} disabled={publishMutation.isPending}>
                                <Flag className="h-4 w-4 mr-2" />
                                {t('cms.common.publish')}
                              </DropdownMenuItem>
                            ) : null}
                            {item.status === 'TRASHED' ? (
                              <DropdownMenuItem onClick={() => { if (confirm(t('modal.deleteConfirm', { name: 'this content' }))) deleteMutation.mutate(item.id); }} disabled={deleteMutation.isPending} className="text-destructive">
                                <Trash2 className="h-4 w-4 mr-2" />
                                {t('cms.content.deletePermanently')}
                              </DropdownMenuItem>
                            ) : (
                              <DropdownMenuItem onClick={() => { if (confirm(t('modal.moveToTrashConfirm', { name: item.title }))) deleteMutation.mutate(item.id); }} disabled={deleteMutation.isPending} className="text-destructive">
                                <Trash2 className="h-4 w-4 mr-2" />
                                {t('cms.content.moveToTrash')}
                              </DropdownMenuItem>
                            )}
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>

              {/* Pagination */}
              {data && data.pagination.totalPages > 1 && (
                <div className="flex items-center justify-between p-4 border-t">
                  <p className="text-sm text-muted-foreground">
                    {t('pagination.showing', { from: (page - 1) * 20 + 1, to: Math.min(page * 20, data.pagination.total), total: data.pagination.total })}
                  </p>
                  <div className="flex gap-2">
                    <Button variant="outline" size="sm" onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page === 1}>
                      {t('cms.common.previous')}
                    </Button>
                    <Button variant="outline" size="sm" onClick={() => setPage(p => Math.min(data!.pagination.totalPages, p + 1))} disabled={page === data.pagination.totalPages}>
                      {t('cms.common.next')}
                    </Button>
                  </div>
                </div>
              )}
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

/** Singletons hold one item, so the listing page says so instead of "Manage ...". */
function singletonDescription(singleton: boolean, t: (key: string) => string): string {
  return singleton ? t('cms.content.singletonDescription') : t('cms.content.manageTypeDescription');
}
