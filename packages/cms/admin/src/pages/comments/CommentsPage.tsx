import { useState } from 'react';
import { Search, MoreHorizontal, Trash2, Check, Flag } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Link } from 'react-router-dom';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { useToast } from '@/hooks/useToast';
import { useConfirm } from '@/hooks/useConfirm';
import { useTranslation } from '@/hooks/useTranslation';
import { formatRelativeTime } from '@/lib/utils';

import { tr } from '@/lib/translate';
interface Comment {
  id: string;
  contentId: string;
  authorId: string | null;
  authorName: string;
  authorEmail: string;
  body?: string;
  excerpt?: string;
  status: 'PENDING' | 'APPROVED' | 'SPAM' | 'TRASHED';
  createdAt: string;
  updatedAt: string;
  content: { id: string; title: string; slug: string };
  author: { id: string; name: string | null; email: string } | null;
}

interface CommentListResponse {
  data: Comment[];
  pagination: { page: number; limit: number; total: number; totalPages: number };
}

export function CommentsPage() {
  const { t } = useTranslation();
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const { confirm } = useConfirm();

  const { data, isLoading } = useQuery({
    queryKey: ['comments', page, search, status],
    queryFn: async () => {
      const params = new URLSearchParams({ page: page.toString(), limit: '20' });
      if (search) params.append('search', search);
      if (status) params.append('status', status);
      const response = await api.get(`/api/v1/comments?${params}`);
      return response.data as CommentListResponse;
    },
  });

  const approveMutation = useMutation({
    mutationFn: (id: string) => api.post(`/api/v1/comments/${id}/approve`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['comments'] });
      toast.success(tr('Comment approved'));
    },
    onError: () => toast.error(tr('Failed to approve')),
  });

  const spamMutation = useMutation({
    mutationFn: (id: string) => api.post(`/api/v1/comments/${id}/spam`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['comments'] });
      toast.success(tr('Marcado como spam'));
    },
    onError: () => toast.error(tr('Failed to mark como spam')),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => api.delete(`/api/v1/comments/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['comments'] });
      toast.success(tr('Comment deleted'));
    },
    onError: () => toast.error(tr('Failed to delete')),
  });

  return (
    <div className="container mx-auto px-4 py-6">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-3xl font-bold">Comments</h1>
          <p className="text-muted-foreground">{tr('Manage site comments')}</p>
        </div>
      </div>

      {/* Filters */}
      <Card className="mb-6">
        <CardContent className="pt-4">
          <div className="flex flex-wrap gap-4">
            <div className="relative flex-1 min-w-[250px]">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder={tr('Search comments...')}
                value={search}
                onChange={(e) => { setSearch(e.target.value); setPage(1); }}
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
                <SelectItem value="PENDING">{t('common.pending')}</SelectItem>
                <SelectItem value="APPROVED">Approved</SelectItem>
                <SelectItem value="SPAM">Spam</SelectItem>
                <SelectItem value="TRASHED">{t('common.trashed')}</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      {/* Comments Table */}
      <Card>
        <CardContent className="p-0">
          {isLoading ? (
            <div className="p-8 text-center">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto" />
              <p className="mt-4 text-muted-foreground">{t('common.loading')}</p>
            </div>
          ) : (
            <>
              <div className="overflow-x-auto">
                <Table className="w-full">
                  <TableHeader>
                    <TableRow className="border-b border-border">
                      <TableHead className="text-left p-4 font-medium text-muted-foreground">Comment</TableHead>
                      <TableHead className="text-left p-4 font-medium text-muted-foreground hidden md:table-cell">{t('common.author')}</TableHead>
                      <TableHead className="text-left p-4 font-medium text-muted-foreground hidden lg:table-cell">{t('nav.content')}</TableHead>
                      <TableHead className="text-left p-4 font-medium text-muted-foreground">{t('common.status')}</TableHead>
                      <TableHead className="text-left p-4 font-medium text-muted-foreground hidden md:table-cell">Post</TableHead>
                      <TableHead className="text-left p-4 font-medium text-muted-foreground hidden lg:table-cell">{t('common.publishedAt')}</TableHead>
                      <TableHead className="text-right p-4 font-medium text-muted-foreground w-[140px]">{t('common.actions')}</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {data?.data.map(comment => (
                      <TableRow key={comment.id} className="border-b border-border/50 hover:bg-accent/50 transition-colors">
                        <TableCell className="p-4">
                          <div className="flex items-center gap-3">
                            <div className="w-10 h-10 rounded-full bg-muted flex items-center justify-center">
                              {comment.authorName?.[0]?.toUpperCase() || '?'}
                            </div>
                            <div>
                              <p className="font-medium">{comment.authorName}</p>
                              <p className="text-xs text-muted-foreground">{comment.authorEmail}</p>
                            </div>
                          </div>
                        </TableCell>
                        <TableCell className="p-4 hidden md:table-cell">
                          {comment.author ? (
                            <p className="text-sm">{comment.author.name || comment.author.email}</p>
                          ) : (
                            <p className="text-sm text-muted-foreground">Anonymous</p>
                          )}
                        </TableCell>
                        <TableCell className="p-4 hidden lg:table-cell">
                          <p className="text-sm line-clamp-2 max-w-[300px]">{comment.body || comment.excerpt || '—'}</p>
                        </TableCell>
                        <TableCell className="p-4">
                          <Badge className={
                            comment.status === 'APPROVED' ? 'bg-green-100 text-green-800' :
                            comment.status === 'PENDING' ? 'bg-yellow-100 text-yellow-800' :
                            comment.status === 'SPAM' ? 'bg-red-100 text-red-800' :
                            'bg-gray-100 text-gray-800'
                          }>
                            {comment.status === 'APPROVED' ? 'Approved' :
                             comment.status === 'PENDING' ? 'Pending' :
                             comment.status === 'SPAM' ? 'Spam' : 'Trash'}
                          </Badge>
                        </TableCell>
                        <TableCell className="p-4 hidden md:table-cell">
                          <Link to={`/content/edit/${comment.content.id}`} className="text-sm font-medium hover:underline">
                            {comment.content.title}
                          </Link>
                        </TableCell>
                        <TableCell className="p-4 hidden lg:table-cell text-muted-foreground">
                          {formatRelativeTime(comment.createdAt)}
                        </TableCell>
                        <TableCell className="p-4 text-right">
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <Button variant="ghost" className="h-8 w-8 p-0">
                                <MoreHorizontal className="h-4 w-4" />
                              </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end">
                              {comment.status !== 'APPROVED' && (
                                <DropdownMenuItem onClick={() => approveMutation.mutate(comment.id)} disabled={approveMutation.isPending}>
                                  <Check className="h-4 w-4 mr-2" />
                                  {tr('Aprovar')}
                                </DropdownMenuItem>
                              )}
                              {comment.status !== 'SPAM' && (
                                <DropdownMenuItem onClick={() => spamMutation.mutate(comment.id)} disabled={spamMutation.isPending}>
                                  <Flag className="h-4 w-4 mr-2" />
                                  {tr('Marcar como Spam')}
                                </DropdownMenuItem>
                              )}
                              <DropdownMenuItem onClick={() => confirm({
                                title: comment.status === 'TRASHED' ? 'Delete permanentemente' : 'Mover para lixeira',
                                description: `Tem certeza?`,
                                variant: 'destructive',
                                onConfirm: () => deleteMutation.mutate(comment.id),
                              })} className="text-destructive">
                                <Trash2 className="h-4 w-4 mr-2" />
                                {comment.status === 'TRASHED' ? 'Delete Permanentemente' : 'Mover para Trash'}
                              </DropdownMenuItem>
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>

              {/* Pagination */}
              {data && data.pagination.totalPages > 1 && (
                <div className="flex items-center justify-between p-4 border-t">
                  <p className="text-sm text-muted-foreground">
                    Showing {(page - 1) * 20 + 1} a {Math.min(page * 20, data.pagination.total)} de {data.pagination.total}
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