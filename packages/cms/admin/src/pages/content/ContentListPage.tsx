import { useEffect, useState } from 'react';
import { Plus, Search, Filter, MoreHorizontal, Edit, Trash2, Eye, Copy, Flag } from 'lucide-react';
import { Link, useSearchParams } from 'react-router-dom';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { useToast } from '@/hooks/useToast';
import { useTranslation } from '@/hooks/useTranslation';
import { formatDate } from '@/lib/utils';

import { tr } from '@/lib/translate';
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
  const [searchParams] = useSearchParams();
  const querySearch = searchParams.get('search') ?? '';
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState(querySearch);

  useEffect(() => {
    setSearch(querySearch);
    setPage(1);
  }, [querySearch]);
  const [status, setStatus] = useState('');
  const [contentType, setContentType] = useState('');
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const { data, isLoading } = useQuery({
    queryKey: ['content', page, search, status, contentType],
    queryFn: async () => {
      const params = new URLSearchParams({ page: page.toString(), limit: '20' });
      if (search) params.append('search', search);
      if (status) params.append('status', status);
      if (contentType) params.append('contentType', contentType);
      const response = await api.get(`/api/v1/content?${params}`);
      return response.data as ContentListResponse;
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => api.delete(`/api/v1/content/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['content'] });
      toast.success(t('content.movedToTrash'));
    },
    onError: () => toast.error(t('toast.error')),
  });

  const publishMutation = useMutation({
    mutationFn: (id: string) => api.post(`/api/v1/content/${id}/publish`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['content'] });
      toast.success(t('toast.published'));
    },
    onError: () => toast.error(t('toast.error')),
  });

  const unpublishMutation = useMutation({
    mutationFn: (id: string) => api.post(`/api/v1/content/${id}/unpublish`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['content'] });
      toast.success(t('toast.unpublished'));
    },
    onError: () => toast.error(t('toast.error')),
  });

  const statusStyles: Record<string, string> = {
    PUBLISHED: 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400',
    DRAFT: 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-400',
    TRASHED: 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400',
    PENDING: 'bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-400',
  };

  return (
    <div className="container mx-auto px-4 py-6">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-3xl font-bold">{t('nav.content')}</h1>
          <p className="text-muted-foreground">{t('content.manageDescription')}</p>
        </div>
        <Link to="/content/create" className="btn btn-primary">
          <Plus className="h-4 w-4 mr-2" />
          {t('common.new')}
        </Link>
      </div>

      {/* Filters */}
      <Card className="mb-6">
        <CardContent className="pt-4">
          <div className="flex flex-wrap gap-4">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder={t('content.searchPlaceholder')}
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && setPage(1)}
                className="pl-10"
              />
            </div>
            <Select value={status} onValueChange={setStatus}>
              <SelectTrigger className="w-[180px]">
                <SelectValue placeholder={t('common.status')} />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="">{t('common.selectAll')}</SelectItem>
                <SelectItem value="PUBLISHED">{t('common.published')}</SelectItem>
                <SelectItem value="DRAFT">{t('common.draft')}</SelectItem>
                <SelectItem value="TRASHED">{t('common.trashed')}</SelectItem>
                <SelectItem value="PENDING">{t('common.pending')}</SelectItem>
              </SelectContent>
            </Select>
            <Select value={contentType} onValueChange={setContentType}>
              <SelectTrigger className="w-[180px]">
                <SelectValue placeholder={t('common.type')} />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="">{t('common.selectAll')}</SelectItem>
                <SelectItem value="post">Post</SelectItem>
                <SelectItem value="page">Page</SelectItem>
              </SelectContent>
            </Select>
            <Button variant="outline" onClick={() => { setSearch(''); setStatus(''); setContentType(''); setPage(1); }}>
              <Filter className="h-4 w-4 mr-2" />
              {t('common.clear')}
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Content Table */}
      <Card>
        <CardContent className="p-0">
          {isLoading ? (
            <div className="p-8 text-center">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto" />
              <p className="mt-4 text-muted-foreground">{t('common.loading')}</p>
            </div>
          ) : (
            <>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-[50px]">{t('common.number')}</TableHead>
                    <TableHead>{t('common.title')}</TableHead>
                    <TableHead className="hidden md:table-cell">{t('common.type')}</TableHead>
                    <TableHead className="hidden lg:table-cell">{t('common.author')}</TableHead>
                    <TableHead>{t('common.status')}</TableHead>
                    <TableHead className="hidden md:table-cell">{t('common.publishedAt')}</TableHead>
                    <TableHead className="w-[120px]">{t('common.actions')}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {data?.data.map((item, index) => (
                    <TableRow key={item.id}>
                      <TableCell className="text-muted-foreground">
                        {(page - 1) * 20 + index + 1}
                      </TableCell>
                      <TableCell className="font-medium max-w-[300px] truncate">{item.title}</TableCell>
                      <TableCell className="hidden md:table-cell">
                        <Badge variant="secondary">{item.contentType.name}</Badge>
                      </TableCell>
                      <TableCell className="hidden lg:table-cell">{item.author.name || '—'}</TableCell>
                      <TableCell>
                        <Badge className={statusStyles[item.status]}>
                          {item.status === 'PUBLISHED' ? t('common.published') : item.status === 'DRAFT' ? t('common.draft') : item.status === 'TRASHED' ? t('common.trashed') : t('common.pending')}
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
                                {t('common.edit')}
                              </Link>
                            </DropdownMenuItem>
                            <DropdownMenuItem asChild>
                              <Link to={`/${item.contentType.slug}/${item.slug}`} target="_blank">
                                <Eye className="h-4 w-4 mr-2" />
                                {t('common.preview')}
                              </Link>
                            </DropdownMenuItem>
                            <DropdownMenuItem asChild>
                              <a href="#" onClick={(e) => { e.preventDefault(); navigator.clipboard.writeText(item.slug); toast.success(t('toast.copied')); }}>
                                <Copy className="h-4 w-4 mr-2" />
                                {t('common.copy')}
                              </a>
                            </DropdownMenuItem>
                            {item.status === 'PUBLISHED' ? (
                              <DropdownMenuItem onClick={() => unpublishMutation.mutate(item.id)} disabled={unpublishMutation.isPending}>
                                <Flag className="h-4 w-4 mr-2" />
                                {t('common.unpublish')}
                              </DropdownMenuItem>
                            ) : item.status === 'DRAFT' ? (
                              <DropdownMenuItem onClick={() => publishMutation.mutate(item.id)} disabled={publishMutation.isPending}>
                                <Flag className="h-4 w-4 mr-2" />
                                {t('common.publish')}
                              </DropdownMenuItem>
                            ) : null}
                            {item.status === 'TRASHED' ? (
                              <DropdownMenuItem onClick={() => { if (confirm(t('modal.deleteConfirm', { name: 'this content' }))) deleteMutation.mutate(item.id); }} disabled={deleteMutation.isPending} className="text-destructive">
                                <Trash2 className="h-4 w-4 mr-2" />
                                {t('content.deletePermanently')}
                              </DropdownMenuItem>
                            ) : (
                              <DropdownMenuItem onClick={() => { if (confirm(t('modal.moveToTrashConfirm', { name: item.title }))) deleteMutation.mutate(item.id); }} disabled={deleteMutation.isPending} className="text-destructive">
                                <Trash2 className="h-4 w-4 mr-2" />
                                Mover para {t('common.trashed')}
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
                      {t('common.previous')}
                    </Button>
                    <Button variant="outline" size="sm" onClick={() => setPage(p => Math.min(data!.pagination.totalPages, p + 1))} disabled={page === data.pagination.totalPages}>
                      {t('common.next')}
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