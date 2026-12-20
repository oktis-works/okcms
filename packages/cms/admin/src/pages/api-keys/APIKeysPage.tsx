import { useState } from 'react';
import { Plus, Search, MoreHorizontal, Trash2, Copy, Key } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Checkbox } from '@/components/ui/checkbox';
import { Skeleton } from '@/components/ui/skeleton';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { useToast } from '@/hooks/useToast';
import { useConfirm } from '@/hooks/useConfirm';
import { useTranslation } from '@/hooks/useTranslation';
import { formatDate, formatRelativeTime } from '@/lib/utils';
import { getDateTimeSettings, zonedWallTimeToUtc } from '@/lib/datetime';

interface ApiKey {
  id: string;
  userId: string;
  name: string;
  keyPrefix: string;
  oneTime: boolean;
  expiresAt: string | null;
  useCount: number;
  lastUsedAt: string | null;
  revokedAt: string | null;
  createdAt: string;
  user: { id: string; name: string | null; email: string };
}

interface ApiKeyListResponse {
  data: ApiKey[];
  pagination: { page: number; limit: number; total: number; totalPages: number };
}

export function APIKeysPage() {
  const { t } = useTranslation();
  const [page, setPage] = useState(1);
      const [search, setSearch] = useState('');
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const { confirm } = useConfirm();

  const { data, isLoading } = useQuery({
    queryKey: ['api-keys', page, search],
    queryFn: async () => {
      const params = new URLSearchParams({ page: page.toString(), limit: '20' });
      if (search) params.append('search', search);
      const response = await api.get(`/api/v1/api-keys?${params}`);
      return response.data as ApiKeyListResponse;
    },
  });

  const createMutation = useMutation({
    mutationFn: (data: { name: string; expiresAt?: string; oneTime?: boolean }) => api.post('/api/v1/api-keys', data),
    onSuccess: (response) => {
      queryClient.invalidateQueries({ queryKey: ['api-keys'] });
      toast.success(t('cms.apiKeys.created'));
      setCreatedKey(response.data.key);
      setShowKeyDialog(true);
    },
    onError: () => { toast.error(t('cms.common.failedToCreate')); },
  });

  const revokeMutation = useMutation({
    mutationFn: (id: string) => api.delete(`/api/v1/api-keys/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['api-keys'] });
      toast.success(t('cms.apiKeys.revoked'));
    },
    onError: () => { toast.error(t('cms.common.failedToRevoke')); },
  });

  const [showCreate, setShowCreate] = useState(false);
  const [showKeyDialog, setShowKeyDialog] = useState(false);
  const [createdKey, setCreatedKey] = useState('');
  const [formData, setFormData] = useState({
    name: '',
    expiresAt: '',
    oneTime: false,
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (formData.name) {
      let expiresAt: string | undefined = formData.expiresAt || undefined;
      if (expiresAt) {
        // Convert wall time (naive, in configured tz) to UTC ISO before sending.
        const { timezone } = getDateTimeSettings();
        expiresAt = zonedWallTimeToUtc(expiresAt, timezone).toISOString();
      }
      createMutation.mutate({
        name: formData.name,
        expiresAt,
        oneTime: formData.oneTime,
      });
      setShowCreate(false);
      setFormData({ name: '', expiresAt: '', oneTime: false });
    }
  };

  return (
    <div className="container mx-auto px-4 py-6">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-3xl font-bold">{t('cms.apiKeys.title')}</h1>
          <p className="text-muted-foreground">{t('cms.apiKeys.description')}</p>
        </div>
        <Button onClick={() => setShowCreate(true)} className="btn btn-primary">
          <Plus className="h-4 w-4 mr-2" />
          {t('cms.apiKeys.addNew')}
        </Button>
      </div>

      <div className="relative max-w-sm mb-4">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        <Input
          placeholder={t('cms.apiKeys.searchPlaceholder')}
          value={search}
          onChange={(e) => { setSearch(e.target.value); setPage(1); }}
          className="pl-10"
        />
      </div>

      {/* Create Modal */}
      <Dialog open={showCreate} onOpenChange={setShowCreate}>
        <DialogContent className="max-w-md p-0 gap-0">
          <DialogHeader className="p-6 border-b">
            <DialogTitle>{t('cms.apiKeys.createNew')}</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSubmit} className="p-6 space-y-4">
              <div>
                <label className="block text-sm font-medium mb-1">{t('cms.common.name')}</label>
                <Input
                  value={formData.name}
                  onChange={e => setFormData(prev => ({ ...prev, name: e.target.value }))}
                  placeholder={t('cms.apiKeys.exampleName')}
                  required
                />
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">{t('cms.apiKeys.expiresAtLabel')}</label>
                <Input
                  type="datetime-local"
                  value={formData.expiresAt}
                  onChange={e => setFormData(prev => ({ ...prev, expiresAt: e.target.value }))}
                />
              </div>
              <div className="flex items-center gap-2">
                <Checkbox
                  id="oneTime"
                  checked={formData.oneTime}
                  onCheckedChange={(checked) => setFormData(prev => ({ ...prev, oneTime: checked === true }))}
                />
                <label htmlFor="oneTime" className="text-sm">{t('cms.apiKeys.singleUseLabel')}</label>
              </div>
              <div className="flex justify-end gap-2 pt-4 border-t">
                <Button type="button" variant="outline" onClick={() => setShowCreate(false)}>{t('cms.common.cancel')}</Button>
                <Button type="submit" disabled={createMutation.isPending}>
                  {createMutation.isPending ? t('cms.apiKeys.creating') : 'Create API Key'}
                </Button>
              </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Key Shown Once Dialog */}
      <Dialog open={showKeyDialog} onOpenChange={setShowKeyDialog}>
        <DialogContent className="max-w-md p-0 gap-0">
          <DialogHeader className="p-6 border-b">
            <DialogTitle>{t('cms.apiKeys.keyShownOnce')}</DialogTitle>
          </DialogHeader>
          <DialogDescription>
            <div className="space-y-4">
              <p className="text-sm text-muted-foreground">{t('cms.apiKeys.keyCopiedWarning')}</p>
              <div className="flex items-center gap-2 p-3 rounded-lg bg-muted border border-border">
                <span className="font-mono text-sm">{createdKey}</span>
                <Button variant="outline" size="sm" onClick={() => navigator.clipboard.writeText(createdKey)}>
                  <Copy className="h-4 w-4 mr-2" />
                  {t('cms.apiKeys.copyKey')}
                </Button>
              </div>
              <p className="text-xs text-muted-foreground">{t('cms.apiKeys.keyNotShownAgain')}</p>
            </div>
          </DialogDescription>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowKeyDialog(false)}>{t('cms.common.close')}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* API Keys List */}
      <div className="space-y-4">
        {isLoading ? (
          Array.from({ length: 5 }).map((_, i) => <ApiKeyCardSkeleton key={i} />)
        ) : data?.data.map(key => (
          <ApiKeyCard
            key={key.id}
            keyData={key}
            onCopy={() => { navigator.clipboard.writeText(key.keyPrefix); toast.success(t('cms.apiKeys.prefixCopied')); }}
            onRevoke={() => confirm({
              title: t('cms.apiKeys.revokeTitle'),
              description: t('apiKeys.revokeConfirmWithName', { name: key.name }),
              variant: 'destructive',
              onConfirm: () => revokeMutation.mutate(key.id),
            })}
          />
        ))}
      </div>

      {/* Pagination */}
      {data && data.pagination.totalPages > 1 && (
        <div className="flex items-center justify-center mt-6 gap-2">
          <Button variant="outline" size="sm" onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page === 1}>
            {t('cms.common.previous')}
          </Button>
          <Button variant="outline" size="sm" onClick={() => setPage(p => Math.min(data!.pagination.totalPages, p + 1))} disabled={page === data.pagination.totalPages}>
            {t('cms.common.next')}
          </Button>
        </div>
      )}
    </div>
  );
}

function ApiKeyCard({ keyData, onCopy, onRevoke }: {
  keyData: ApiKey;
  onCopy: () => void;
  onRevoke: () => void;
}) {
  const { t } = useTranslation();
  const isRevoked = !!keyData.revokedAt;
  const isExpired = keyData.expiresAt && new Date(keyData.expiresAt) < new Date();

  return (
    <Card className={isRevoked || isExpired ? 'opacity-60' : ''}>
      <CardContent className="p-4">
        <div className="flex items-start justify-between">
          <div className="flex items-center gap-4">
            <div className="p-3 rounded-lg bg-purple-100 dark:bg-purple-900/30">
              <Key className="h-6 w-6 text-purple-600 dark:text-purple-400" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="font-semibold">{keyData.name}</h3>
                <Badge variant={isRevoked ? 'destructive' : isExpired ? 'secondary' : 'default'}>
                  {isRevoked ? t('cms.apiKeys.statusRevoked') : isExpired ? t('cms.apiKeys.statusExpired') : t('cms.apiKeys.statusActive')}
                </Badge>
                {keyData.oneTime && <Badge variant="secondary">{t('cms.apiKeys.singleUse')}</Badge>}
              </div>
              <p className="text-sm text-muted-foreground font-mono">{keyData.keyPrefix}••••••••</p>
              <p className="text-xs text-muted-foreground">{t('cms.apiKeys.createdBy')} {keyData.user.name || keyData.user.email} • {formatRelativeTime(keyData.createdAt)}</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <span>{t('cms.apiKeys.uses')}: {keyData.useCount}</span>
              {keyData.lastUsedAt && (
                <>
                  <span>•</span>
                  {t('cms.apiKeys.lastUsedLabel')} {formatRelativeTime(keyData.lastUsedAt)}
                </>
              )}
              {keyData.expiresAt && (
                <>
                  <span>•</span>
                  <span className={isExpired ? 'text-destructive' : ''}>
                    {t('cms.apiKeys.expiresLabel')} {formatDate(keyData.expiresAt)}
                  </span>
                </>
              )}
            </div>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="sm" className="h-8 w-8 p-0">
                  <MoreHorizontal className="h-4 w-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem onClick={onCopy}>
                  <Copy className="h-4 w-4 mr-2" />
                  {t('cms.apiKeys.copyPrefix')}
                </DropdownMenuItem>
                {!isRevoked && (
                  <DropdownMenuItem onClick={onRevoke} className="text-destructive">
                    <Trash2 className="h-4 w-4 mr-2" />
                    {t('cms.apiKeys.revoke')}
                  </DropdownMenuItem>
                )}
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
      </CardContent>
      </Card>
    );
  }

function ApiKeyCardSkeleton() {
  return (
    <Card>
      <CardContent className="p-4">
        <div className="flex items-center gap-4">
          <Skeleton className="h-12 w-12 rounded-lg" />
          <div className="flex-1 space-y-2">
            <Skeleton className="h-5 w-1/3" />
            <Skeleton className="h-4 w-1/4" />
            <Skeleton className="h-3 w-1/2" />
          </div>
        </div>
      </CardContent>
    </Card>
  );
}