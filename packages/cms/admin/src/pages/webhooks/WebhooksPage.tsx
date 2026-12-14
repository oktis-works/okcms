import { useState } from 'react';
import { Plus, MoreHorizontal, Edit, Trash2, Wifi, Send, Eye } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Checkbox } from '@/components/ui/checkbox';
import { Textarea } from '@/components/ui/textarea';
import { Skeleton } from '@/components/ui/skeleton';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { useToast } from '@/hooks/useToast';
import { useConfirm } from '@/hooks/useConfirm';
import { useTranslation } from '@/hooks/useTranslation';
import { formatDate } from '@/lib/utils';

interface Webhook {
  id: string;
  name: string;
  url: string;
  events: string[];
  authType: 'none' | 'bearer' | 'basic' | 'api_key' | 'hmac_sha256';
  authConfig: Record<string, unknown>;
  active: boolean;
  createdAt: string;
  updatedAt: string;
}

interface WebhookListResponse {
  data: Webhook[];
  pagination: { page: number; limit: number; total: number; totalPages: number };
}

interface WebhookLog {
  id: string;
  webhookId: string;
  event: string;
  statusCode: number | null;
  responseBody: string | null;
  errorMessage: string | null;
  createdAt: string;
}

interface WebhookLogsResponse {
  data: WebhookLog[];
  pagination: { page: number; limit: number; total: number; totalPages: number };
}

interface WebhookFormState {
  name: string;
  url: string;
  events: string[];
  authType: Webhook['authType'];
  authConfig: Record<string, unknown>;
}

const emptyForm: WebhookFormState = {
  name: '',
  url: '',
  events: [],
  authType: 'none',
  authConfig: {},
};

const availableEvents = [
  'content.created', 'content.updated', 'content.published', 'content.unpublished', 'content.deleted', 'content.trashed',
  'user.created', 'user.updated', 'user.deleted', 'user.login',
  'media.uploaded', 'media.deleted',
  'comment.created', 'comment.approved', 'comment.spam', 'comment.trashed',
  'settings.updated', 'theme.activated', 'plugin.activated', 'plugin.deactivated',
];

export function WebhooksPage() {
  const { t } = useTranslation();
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [logsWebhook, setLogsWebhook] = useState<Webhook | null>(null);
  const [formData, setFormData] = useState<WebhookFormState>(emptyForm);
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const { confirm } = useConfirm();

  const { data, isLoading } = useQuery({
    queryKey: ['webhooks', page, search],
    queryFn: async () => {
      const params = new URLSearchParams({ page: page.toString(), limit: '20' });
      if (search) params.append('search', search);
      const response = await api.get(`/api/v1/webhooks?${params}`);
      return response.data as WebhookListResponse;
    },
  });

  const createMutation = useMutation({
    mutationFn: (data: WebhookFormState) => api.post('/api/v1/webhooks', data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['webhooks'] });
      toast.success(t('webhooks.created'));
    },
    onError: () => { toast.error(t('common.failedToCreate')); },
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, data }: { id: string; data: WebhookFormState }) => api.put(`/api/v1/webhooks/${id}`, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['webhooks'] });
      toast.success(t('webhooks.updated'));
    },
    onError: () => { toast.error(t('common.failedToUpdate')); },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => api.delete(`/api/v1/webhooks/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['webhooks'] });
      toast.success(t('webhooks.deleted'));
    },
    onError: () => { toast.error(t('common.failedToDelete')); },
  });

  const testMutation = useMutation({
    mutationFn: (id: string) => api.post(`/api/v1/webhooks/${id}/test`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['webhook-logs'] });
      toast.success(t('webhooks.testSent'));
    },
    onError: () => { toast.error(t('webhooks.testFailed')); },
  });

  const openCreate = () => {
    setEditingId(null);
    setFormData(emptyForm);
    setShowForm(true);
  };

  const openEdit = (webhook: Webhook) => {
    setEditingId(webhook.id);
    setFormData({
      name: webhook.name,
      url: webhook.url,
      events: webhook.events,
      authType: webhook.authType,
      authConfig: webhook.authConfig ?? {},
    });
    setShowForm(true);
  };

  const closeForm = () => {
    setShowForm(false);
    setEditingId(null);
    setFormData(emptyForm);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.name || !formData.url) return;

    if (editingId) {
      updateMutation.mutate(
        { id: editingId, data: formData },
        { onSuccess: () => closeForm() }
      );
    } else {
      createMutation.mutate(formData, { onSuccess: () => closeForm() });
    }
  };

  const isSaving = createMutation.isPending || updateMutation.isPending;

  return (
    <div className="container mx-auto px-4 py-6">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-3xl font-bold">Webhooks</h1>
          <p className="text-muted-foreground">{t('webhooks.description')}</p>
        </div>
        <Button onClick={openCreate} className="btn btn-primary">
          <Plus className="h-4 w-4 mr-2" />
          {t('webhooks.addNew')}
        </Button>
      </div>

      <div className="mb-4">
        <Input
          value={search}
          onChange={e => {
            setSearch(e.target.value);
            setPage(1);
          }}
          placeholder={t('webhooks.searchPlaceholder')}
          className="max-w-sm"
        />
      </div>

      {/* Create / Edit Webhook Modal */}
      <Dialog open={showForm} onOpenChange={(open) => { if (!open) closeForm(); }}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>{editingId ? 'Edit Webhook' : 'Create Webhook'}</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSubmit} className="space-y-6">
              <div>
                <label className="block text-sm font-medium mb-1">{t('common.name')}</label>
                <Input
                  value={formData.name}
                  onChange={e => setFormData(prev => ({ ...prev, name: e.target.value }))}
                  placeholder={t('webhooks.exampleSlack')}
                  required
                />
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">{t('webhooks.urlRequired')}</label>
                <Input
                  type="url"
                  value={formData.url}
                  onChange={e => setFormData(prev => ({ ...prev, url: e.target.value }))}
                  placeholder={t('webhooks.urlPlaceholder')}
                  required
                />
              </div>
              <div>
                <label className="block text-sm font-medium mb-2">Eventos</label>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 max-h-60 overflow-y-auto border rounded-lg p-4">
                  {availableEvents.map(event => (
                    <label key={event} className="flex items-center gap-2 text-sm cursor-pointer">
                      <Checkbox
                        checked={formData.events.includes(event)}
                        onCheckedChange={(checked) => setFormData(prev => ({
                          ...prev,
                          events: checked
                            ? [...prev.events, event]
                            : prev.events.filter(item => item !== event)
                        }))}
                      />
                      <span>{event}</span>
                    </label>
                  ))}
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">Authentication</label>
                <Select value={formData.authType} onValueChange={v => setFormData(prev => ({ ...prev, authType: v as Webhook['authType'] }))}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">No</SelectItem>
                    <SelectItem value="bearer">{t('webhooks.bearerToken')}</SelectItem>
                    <SelectItem value="basic">{t('webhooks.basicAuth')}</SelectItem>
                    <SelectItem value="api_key">{t('webhooks.apiKey')}</SelectItem>
                    <SelectItem value="hmac_sha256">{t('webhooks.hmacSha256')}</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              {formData.authType !== 'none' && (
                <div>
                  <label className="block text-sm font-medium mb-1">Configuration de Auth (JSON)</label>
                  <Textarea
                    value={JSON.stringify(formData.authConfig, null, 2)}
                    onChange={e => {
                      try {
                        setFormData(prev => ({ ...prev, authConfig: JSON.parse(e.target.value || '{}') }));
                      } catch {
                        // keep the previous config while the JSON is incomplete
                      }
                    }}
                    placeholder={t('webhooks.examplePayload')}
                    rows={4}
                    className="font-mono text-sm"
                  />
                </div>
              )}
              <div className="flex justify-end gap-2 pt-4 border-t">
                <Button type="button" variant="outline" onClick={closeForm}>{t('common.cancel')}</Button>
                <Button type="submit" disabled={isSaving}>
                  {isSaving ? 'Saving...' : editingId ? 'Save changes' : 'Create Webhook'}
                </Button>
              </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Webhook Logs Modal */}
      {logsWebhook && (
        <WebhookLogsModal webhook={logsWebhook} onClose={() => setLogsWebhook(null)} />
      )}

      {/* Webhooks List */}
      <div className="space-y-4">
        {isLoading ? (
          Array.from({ length: 5 }).map((_, i) => <WebhookCardSkeleton key={i} />)
        ) : data?.data.length === 0 ? (
          <Card>
            <CardContent className="p-8 text-center text-muted-foreground">
              {t('webhooks.noneConfigured')}
            </CardContent>
          </Card>
        ) : data?.data.map(webhook => (
          <WebhookCard
            key={webhook.id}
            webhook={webhook}
            onTest={() => testMutation.mutate(webhook.id)}
            onEdit={() => openEdit(webhook)}
            onDelete={() => confirm({
              title: 'Delete webhook',
              description: `Are you sure you want to delete "${webhook.name}"?`,
              variant: 'destructive',
              onConfirm: () => deleteMutation.mutate(webhook.id),
            })}
            onLogs={() => setLogsWebhook(webhook)}
          />
        ))}
      </div>

      {/* Pagination */}
      {data && data.pagination.totalPages > 1 && (
        <div className="flex items-center justify-center mt-6 gap-2">
          <Button variant="outline" size="sm" onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page === 1}>
            {t('common.previous')}
          </Button>
          <Button variant="outline" size="sm" onClick={() => setPage(p => Math.min(data!.pagination.totalPages, p + 1))} disabled={page === data.pagination.totalPages}>
            {t('common.next')}
          </Button>
        </div>
      )}
    </div>
  );
}

function WebhookLogsModal({ webhook, onClose }: { webhook: Webhook; onClose: () => void }) {
  const { t } = useTranslation();
  const { data, isLoading, isError } = useQuery({
    queryKey: ['webhook-logs', webhook.id],
    queryFn: async () => {
      const response = await api.get(`/api/v1/webhooks/${webhook.id}/logs?limit=50`);
      return response.data as WebhookLogsResponse;
    },
  });

  return (
    <Dialog open onOpenChange={(open) => { if (!open) onClose(); }}>
      <DialogContent className="max-w-3xl p-0 gap-0">
        <DialogHeader className="p-6 border-b">
          <DialogTitle>{t('webhooks.deliveryLogs')}</DialogTitle>
          <DialogDescription>{webhook.name} — {webhook.url}</DialogDescription>
        </DialogHeader>
        <div className="p-6 max-h-[70vh] overflow-y-auto space-y-3">
          {isLoading ? (
            <p className="text-sm text-muted-foreground">{t('webhooks.loadingLogs')}</p>
          ) : isError ? (
            <p className="text-sm text-destructive">{t('webhooks.couldNotLoadLogs')}</p>
          ) : data && data.data.length > 0 ? (
            data.data.map(log => (
              <div key={log.id} className="border rounded-lg p-3 space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Badge variant={log.errorMessage ? 'destructive' : log.statusCode && log.statusCode < 400 ? 'default' : 'secondary'}>
                      {log.errorMessage ? 'Error' : log.statusCode ?? 'Sem resposta'}
                    </Badge>
                    <code className="text-xs">{log.event}</code>
                  </div>
                  <span className="text-xs text-muted-foreground">{formatDate(log.createdAt)}</span>
                </div>
                {log.errorMessage && (
                  <p className="text-xs text-destructive">{log.errorMessage}</p>
                )}
                {log.responseBody && (
                  <pre className="text-xs bg-muted/50 rounded p-2 overflow-x-auto max-h-32">
                    {log.responseBody}
                  </pre>
                )}
              </div>
            ))
          ) : (
            <p className="text-sm text-muted-foreground">{t('webhooks.noDeliveries')}</p>
          )}
        </div>
        <DialogFooter className="p-6 border-t">
          <Button variant="outline" onClick={onClose}>Close</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function WebhookCard({ webhook, onTest, onEdit, onDelete, onLogs }: {
  webhook: Webhook;
  onTest: () => void;
  onEdit: () => void;
  onDelete: () => void;
  onLogs: () => void;
}) {
  const { t } = useTranslation();
  return (
    <Card className={!webhook.active ? 'opacity-60' : ''}>
      <CardContent className="p-4">
        <div className="flex items-start justify-between">
          <div className="flex items-center gap-4">
            <div className="p-3 rounded-lg bg-blue-100 dark:bg-blue-900/30">
              <Wifi className="h-6 w-6 text-blue-600 dark:text-blue-400" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="font-semibold">{webhook.name}</h3>
                <Badge variant={webhook.active ? 'default' : 'secondary'}>
                  {webhook.active ? 'Active' : 'Inactive'}
                </Badge>
                <Badge variant="secondary">{webhook.authType}</Badge>
              </div>
              <p className="text-sm text-muted-foreground truncate max-w-[400px]">{webhook.url}</p>
              <div className="flex flex-wrap gap-1 mt-2">
                {webhook.events.slice(0, 5).map(event => (
                  <Badge key={event} variant="secondary" className="text-xs">{event}</Badge>
                ))}
                {webhook.events.length > 5 && (
                  <Badge variant="secondary" className="text-xs">+{webhook.events.length - 5} mais</Badge>
                )}
              </div>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="sm" className="h-8 w-8 p-0">
                  <MoreHorizontal className="h-4 w-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem onClick={onTest}>
                  <Send className="h-4 w-4 mr-2" />
                  {t('webhooks.test')}
                </DropdownMenuItem>
                <DropdownMenuItem onClick={onLogs}>
                  <Eye className="h-4 w-4 mr-2" />
                  {t('webhooks.viewLogs')}
                </DropdownMenuItem>
                <DropdownMenuItem onClick={onEdit}>
                  <Edit className="h-4 w-4 mr-2" />
                  {t('common.edit')}
                </DropdownMenuItem>
                <DropdownMenuItem onClick={onDelete} className="text-destructive">
                  <Trash2 className="h-4 w-4 mr-2" />
                  {t('common.delete')}
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
        </CardContent>
      </Card>
    );
  }

function WebhookCardSkeleton() {
  return (
    <Card>
      <CardContent className="p-4">
        <div className="flex items-center gap-4">
          <Skeleton className="h-12 w-12 rounded-lg" />
          <div className="flex-1 space-y-2">
            <Skeleton className="h-5 w-1/3" />
            <Skeleton className="h-4 w-1/4" />
            <Skeleton className="h-4 w-1/2" />
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
