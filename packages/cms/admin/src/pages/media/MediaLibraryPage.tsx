import { useState, useCallback } from 'react';
import { Upload, Search, MoreHorizontal, Download, Trash2, Image, FileText, Video, Music, Copy } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Checkbox } from '@/components/ui/checkbox';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { useToast } from '@/hooks/useToast';
import { useTranslation } from '@/hooks/useTranslation';
import { useConfirm } from '@/hooks/useConfirm';
import { cn, formatRelativeTime } from '@/lib/utils';

interface MediaItem {
  id: string;
  filename: string;
  originalFilename: string;
  mimeType: string;
  sizeBytes: number;
  url: string;
  title: string | null;
  altText: string | null;
  createdAt: string;
}

interface MediaListResponse {
  data: MediaItem[];
  pagination: { page: number; limit: number; total: number; totalPages: number };
}

const MIME_TYPE_ICONS: Record<string, typeof Image> = {
  'image/': Image,
  'video/': Video,
  'audio/': Music,
  'application/': FileText,
};

function getMimeIcon(mimeType: string) {
  for (const [prefix, Icon] of Object.entries(MIME_TYPE_ICONS)) {
    if (mimeType.startsWith(prefix)) return Icon;
  }
  return FileText;
}

export function MediaLibraryPage() {
  const { t } = useTranslation();
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [mimeType, setMimeType] = useState('');
  const [sortBy, setSortBy] = useState('createdAt');
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const { data, isLoading } = useQuery({
    queryKey: ['media', page, search, mimeType, sortBy],
    queryFn: async () => {
      const params = new URLSearchParams({ page: page.toString(), limit: viewMode === 'grid' ? '40' : '20' });
      if (search) params.append('search', search);
      if (mimeType) params.append('mimeType', mimeType);
      params.append('sortBy', sortBy);
      const response = await api.get(`/api/v1/media?${params}`);
      return response.data as MediaListResponse;
    },
  });

  const uploadMutation = useMutation({
    mutationFn: (file: File) => {
      const formData = new FormData();
      formData.append('file', file);
      return api.post('/api/v1/media/upload', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['media'] });
      toast.success(t('cms.media.uploadCompleted'));
    },
    onError: () => toast.error(t('cms.media.uploadError')),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => api.delete(`/api/v1/media/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['media'] });
      toast.success(t('cms.media.deleted'));
    },
    onError: () => toast.error(t('cms.common.failedToDelete')),
  });

  const bulkDeleteMutation = useMutation({
    mutationFn: (ids: string[]) => api.post('/api/v1/media/bulk-delete', { ids }),
    onSuccess: () => {
      setSelectedIds([]);
      queryClient.invalidateQueries({ queryKey: ['media'] });
      toast.success(t('cms.media.bulkDelete'));
    },
    onError: () => toast.error(t('cms.common.failedToDelete')),
  });

  const toggleSelected = (id: string, checked: boolean) => {
    setSelectedIds((current) => checked ? [...new Set([...current, id])] : current.filter((item) => item !== id));
  };

  const handleFileSelect = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (files) {
      Array.from(files).forEach(file => uploadMutation.mutate(file));
    }
    e.target.value = '';
  }, []);

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
  }, []);

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.dataTransfer.files) {
      Array.from(e.dataTransfer.files).forEach(file => uploadMutation.mutate(file));
    }
  }, []);

  return (
    <div className="container mx-auto px-4 py-6"
      onDragOver={handleDragOver}
      onDrop={handleDrop}
    >
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-3xl font-bold">{t('cms.media.library')}</h1>
          <p className="text-muted-foreground">{t('cms.media.description')}</p>
        </div>
        <div className="flex items-center gap-2">
          <label className="btn btn-outline cursor-pointer">
            <Upload className="h-4 w-4 mr-2" />
            {t('cms.media.addFiles')}
            <input type="file" multiple onChange={handleFileSelect} className="hidden" accept="image/*,video/*,audio/*,application/pdf" />
          </label>
        </div>
      </div>

      {/* Upload Zone */}
      <div
        className={cn(
          'border-2 border-dashed rounded-xl p-8 mb-6 text-center transition-colors',
          uploadMutation.isPending ? 'border-primary bg-primary/5' : 'border-border hover:border-primary'
        )}
        onDragOver={handleDragOver}
        onDrop={handleDrop}
      >
        <input type="file" multiple onChange={handleFileSelect} className="hidden" id="file-upload" accept="image/*,video/*,audio/*,application/pdf" />
        <Upload className="mx-auto h-12 w-12 text-muted-foreground mb-4" />
        <p className="text-lg font-medium mb-2">{t('cms.media.dragDrop')}</p>
        <p className="text-sm text-muted-foreground">{t('cms.media.supports')}</p>
        <Button variant="outline" className="mt-4" onClick={() => document.getElementById('file-upload')?.click()}>
          {t('cms.media.selectFiles')}
        </Button>
        {uploadMutation.isPending && (
          <div className="mt-4 text-sm text-primary">{t('media.uploading', { count: Array.isArray(uploadMutation.variables) ? uploadMutation.variables.length : 1 })}</div>
        )}
      </div>

      {/* Filters */}
      <Card className="mb-6">
        <CardContent className="pt-4">
          <div className="flex flex-wrap gap-4">
            <div className="relative flex-1 min-w-[250px]">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder={t('cms.media.searchPlaceholder')}
                value={search}
                onChange={(e) => { setSearch(e.target.value); setPage(1); }}
                onKeyDown={(e) => e.key === 'Enter' && setPage(1)}
                className="pl-10"
              />
            </div>
            <Select value={mimeType} onValueChange={setMimeType}>
              <SelectTrigger className="w-[180px]">
                <SelectValue placeholder={t('cms.common.type')} />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="">{t('cms.common.selectAll')}</SelectItem>
                <SelectItem value="image/">Images</SelectItem>
                <SelectItem value="video/">Videos</SelectItem>
                <SelectItem value="audio/">{t('cms.media.audio')}</SelectItem>
                <SelectItem value="application/pdf">PDFs</SelectItem>
              </SelectContent>
            </Select>
            <Select value={sortBy} onValueChange={(value) => { setSortBy(value); setPage(1); }}>
              <SelectTrigger className="w-[180px]"><SelectValue placeholder={t('cms.common.sort')} /></SelectTrigger>
              <SelectContent>
                <SelectItem value="createdAt">{t('cms.common.date')}</SelectItem>
                <SelectItem value="filename">{t('cms.common.name')}</SelectItem>
                <SelectItem value="sizeBytes">{t('cms.common.size')}</SelectItem>
              </SelectContent>
            </Select>
            <div className="flex items-center gap-2">
              <Button variant="outline" size="icon" onClick={() => setViewMode('grid')} className={viewMode === 'grid' ? 'bg-primary text-primary-foreground' : ''}>
                <Image className="h-4 w-4" />
              </Button>
              <Button variant="outline" size="icon" onClick={() => setViewMode('list')} className={viewMode === 'list' ? 'bg-primary text-primary-foreground' : ''}>
                <FileText className="h-4 w-4" />
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {selectedIds.length > 0 && (
        <Card className="mb-6">
          <CardContent className="py-3 flex items-center gap-3">
            <span className="text-sm text-muted-foreground">{selectedIds.length}</span>
            <Button variant="destructive" size="sm" onClick={() => bulkDeleteMutation.mutate(selectedIds)} disabled={bulkDeleteMutation.isPending}>
              <Trash2 className="h-4 w-4 mr-2" />{t('cms.media.bulkDelete')}
            </Button>
            <Button variant="ghost" size="sm" onClick={() => setSelectedIds([])}>{t('cms.common.clear')}</Button>
          </CardContent>
        </Card>
      )}

      {/* Media Grid/List */}
      <Card>
        <CardContent className="p-0">
          {isLoading ? (
            <div className="p-8 text-center">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto" />
              <p className="mt-4 text-muted-foreground">{t('cms.common.loading')}</p>
            </div>
          ) : data?.data.length === 0 ? (
            <div className="py-16 text-center">
              <Image className="mx-auto h-16 w-16 text-muted-foreground mb-4" />
              <h3 className="text-lg font-medium mb-2">{t('cms.media.noMedia')}</h3>
              <p className="text-muted-foreground mb-4">{t('cms.media.uploadFirst')}</p>
              <Button onClick={() => document.getElementById('file-upload')?.click()}>
                <Upload className="h-4 w-4 mr-2" />
                {t('cms.media.upload')}
              </Button>
            </div>
          ) : (
            <>
              {viewMode === 'grid' ? (
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-4 p-4">
                  {data!.data.map(item => (
                    <MediaGridItem key={item.id} item={item} selected={selectedIds.includes(item.id)} onToggle={toggleSelected} onDelete={deleteMutation.mutate} />
                  ))}
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <Table className="w-full">
                    <TableHeader>
                      <TableRow className="border-b border-border">
                        <TableHead className="w-[50px]"><Checkbox checked={data!.data.length > 0 && data!.data.every((item) => selectedIds.includes(item.id))} onCheckedChange={(checked) => data?.data.forEach((item) => toggleSelected(item.id, checked === true))} aria-label={t('cms.common.selectAll')} /></TableHead>
                        <TableHead className="text-left p-4 font-medium text-muted-foreground">File</TableHead>
                        <TableHead className="text-left p-4 font-medium text-muted-foreground hidden md:table-cell">{t('cms.common.type')}</TableHead>
                        <TableHead className="text-left p-4 font-medium text-muted-foreground hidden lg:table-cell">{t('cms.common.size')}</TableHead>
                        <TableHead className="text-left p-4 font-medium text-muted-foreground hidden md:table-cell">{t('cms.common.publishedAt')}</TableHead>
                        <TableHead className="text-right p-4 font-medium text-muted-foreground w-[120px]">{t('cms.common.actions')}</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {data!.data.map(item => (
                        <TableRow key={item.id} className="border-b border-border/50 hover:bg-accent/50 transition-colors">
                          <TableCell className="p-4"><Checkbox checked={selectedIds.includes(item.id)} onCheckedChange={(checked) => toggleSelected(item.id, checked === true)} aria-label={item.originalFilename} /></TableCell>
                          <TableCell className="p-4">
                            <div className="flex items-center gap-3">
                              <MimeIcon mimeType={item.mimeType} className="h-10 w-10 text-muted-foreground" />
                              <div>
                                <p className="font-medium truncate max-w-[200px]">{item.originalFilename}</p>
                                <p className="text-sm text-muted-foreground">{item.mimeType}</p>
                              </div>
                            </div>
                          </TableCell>
                          <TableCell className="p-4 hidden md:table-cell">
                            <Badge variant="secondary">{item.mimeType.split('/')[0]}</Badge>
                          </TableCell>
                          <TableCell className="p-4 hidden lg:table-cell text-muted-foreground">
                            {(item.sizeBytes / 1024 / 1024).toFixed(2)} MB
                          </TableCell>
                          <TableCell className="p-4 hidden md:table-cell text-muted-foreground">
                            {formatRelativeTime(item.createdAt)}
                          </TableCell>
                          <TableCell className="p-4 text-right">
                            <MediaActions item={item} onDelete={deleteMutation.mutate} />
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              )}

              {/* Pagination */}
              {data && data.pagination.totalPages > 1 && (
                <div className="flex items-center justify-between p-4 border-t">
                  <p className="text-sm text-muted-foreground">
                    {t('media.paginationInfo', {
                      start: (page - 1) * (viewMode === 'grid' ? 40 : 20) + 1,
                      end: Math.min(page * (viewMode === 'grid' ? 40 : 20), data.pagination.total),
                      total: data.pagination.total,
                    })}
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

function MediaGridItem({ item, selected, onToggle, onDelete }: { item: MediaItem; selected: boolean; onToggle: (id: string, checked: boolean) => void; onDelete: (id: string) => void }) {
  const { t } = useTranslation();
  const { confirm } = useConfirm();
  const MimeIcon = getMimeIcon(item.mimeType);
  const isImage = item.mimeType.startsWith('image/');

  return (
    <div className="group relative border border-border rounded-xl overflow-hidden bg-background hover:shadow-lg transition-shadow">
      <Checkbox checked={selected} onCheckedChange={(checked) => onToggle(item.id, checked === true)} aria-label={item.originalFilename} className="absolute left-2 top-2 z-10 bg-background" />
      <div className="aspect-square relative overflow-hidden bg-muted">
        {isImage ? (
          <img src={item.url} alt={item.altText || item.originalFilename} className="w-full h-full object-cover" loading="lazy" />
        ) : (
          <div className="w-full h-full flex items-center justify-center">
            <MimeIcon className="h-12 w-12 text-muted-foreground" />
          </div>
        )}
        <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-2 p-4">
          <Button variant="default" size="icon" className="bg-white" onClick={() => window.open(item.url, '_blank')}>
            <Download className="h-4 w-4" />
          </Button>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="default" size="icon" className="bg-white">
                <MoreHorizontal className="h-4 w-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onClick={() => navigator.clipboard.writeText(item.url)}>
                <Copy className="h-4 w-4 mr-2" />
                {t('cms.common.copy')}
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => { void (async () => { if (await confirm({ title: t('cms.common.delete'), description: t('modal.deleteConfirm', { name: item.originalFilename }), variant: 'destructive' })) onDelete(item.id); })(); }} className="text-destructive">
                <Trash2 className="h-4 w-4 mr-2" />
                {t('cms.common.delete')}
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>
      <div className="p-3">
        <p className="font-medium truncate">{item.originalFilename}</p>
        <p className="text-xs text-muted-foreground truncate">{item.mimeType} • {(item.sizeBytes / 1024).toFixed(1)} KB</p>
      </div>
    </div>
  );
}

function MediaActions({ item, onDelete }: { item: MediaItem; onDelete: (id: string) => void }) {
  const { t } = useTranslation();
  const { confirm } = useConfirm();
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" className="h-8 w-8">
          <MoreHorizontal className="h-4 w-4" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem onClick={() => navigator.clipboard.writeText(item.url)}>
          <Copy className="h-4 w-4 mr-2" />
          {t('cms.common.copy')}
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => window.open(item.url, '_blank')}>
          <Download className="h-4 w-4 mr-2" />
          {t('cms.common.download')}
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => { void (async () => { if (await confirm({ title: t('cms.common.delete'), description: t('modal.deleteConfirm', { name: 'this file' }), variant: 'destructive' })) onDelete(item.id); })(); }} className="text-destructive">
          <Trash2 className="h-4 w-4 mr-2" />
          {t('cms.common.delete')}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function MimeIcon({ mimeType, className }: { mimeType: string; className?: string }) {
  const Icon = getMimeIcon(mimeType);
  return <Icon className={className} aria-hidden="true" />;
}
