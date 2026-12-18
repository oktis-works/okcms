import { useState } from 'react';
import { Plus, MoreHorizontal, Trash2, Check, Plug, Zap, Puzzle, AlertTriangle, Loader2, User, Settings, Package, Layout, FileText, Image, Users, MessageSquare, Tags, List, Database, CalendarClock, Palette, Webhook, Key, History, Shield, Globe, Code } from 'lucide-react';
import { Label } from '@/components/ui/label';
import { Card, CardContent } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { useToast } from '@/hooks/useToast';
import { useConfirm } from '@/hooks/useConfirm';
import { useTranslation } from '@/hooks/useTranslation';

interface Plugin {
  id: string;
  name: string;
  slug: string;
  version: string;
  status: 'INSTALLED' | 'ACTIVE' | 'INACTIVE';
  enabled: boolean;
  manifest: Record<string, unknown>;
  compatibility: Record<string, unknown>;
  description?: string;
  isSystem?: boolean;
  meta: Record<string, unknown>;
  createdAt: string;
  updatedAt: string;
  dependencies: Array<{ plugin: string; versionRange: string }>;
  slots: Array<{ slotName: string; componentId: string; config: Record<string, unknown> }>;
}

interface PluginListResponse {
  data: Plugin[];
  pagination: { page: number; limit: number; total: number; totalPages: number };
}

/**
 * Maps a plugin manifest sidebar icon string to a lucide-react component.
 * Falls back to Puzzle when the icon name is unknown or missing.
 */
/** Reads `admin.sidebar.icon` from an untyped plugin manifest. */
function getSidebarIconName(manifest: Record<string, unknown> | undefined): string {
  const admin = manifest?.admin as { sidebar?: { icon?: string } } | undefined;
  return admin?.sidebar?.icon ?? '';
}

const PLUGIN_ICONS: Record<string, React.ElementType> = {
  user: User,
  settings: Settings,
  package: Package,
  layout: Layout,
  file: FileText,
  image: Image,
  users: Users,
  message: MessageSquare,
  tag: Tags,
  list: List,
  database: Database,
  calendar: CalendarClock,
  palette: Palette,
  webhook: Webhook,
  key: Key,
  history: History,
  shield: Shield,
  globe: Globe,
  code: Code,
};

function PluginIcon({ name }: { name: string }) {
  const Icon = PLUGIN_ICONS[name.toLowerCase()] || Puzzle;
  return <Icon className="h-6 w-6 text-primary" />;
}

export function PluginsPage() {
  const { t } = useTranslation();
  const [page, setPage] = useState(1);
  const [showInstallModal, setShowInstallModal] = useState(false);
  const [installSource, setInstallSource] = useState('');
  const [installVersion, setInstallVersion] = useState('');
  const [isInstalling, setIsInstalling] = useState(false);
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const { confirm } = useConfirm();

  const handleInstall = async () => {
    if (!installSource.trim()) return;
    setIsInstalling(true);
    try {
      await installMutation.mutateAsync({ source: installSource, version: installVersion || undefined });
      toast.success(t('cms.toast.pluginInstalled'));
      setShowInstallModal(false);
      setInstallSource('');
      setInstallVersion('');
    } catch {
      toast.error(t('cms.toast.pluginInstallError'));
    } finally {
      setIsInstalling(false);
    }
  };

  const { data, isLoading } = useQuery({
    queryKey: ['plugins', page],
    queryFn: async () => {
      const params = new URLSearchParams({ page: page.toString(), limit: '20' });
      const response = await api.get(`/api/v1/plugins?${params}`);
      return response.data as PluginListResponse;
    },
  });

  const installMutation = useMutation({
    mutationFn: (params: { source: string; version?: string }) => api.post('/api/v1/plugins/install', params),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['plugins'] });
      toast.success(t('cms.toast.pluginInstalled'));
    },
    onError: () => toast.error(t('cms.toast.pluginInstallError')),
  });

  const activateMutation = useMutation({
    mutationFn: (id: string) => api.post(`/api/v1/plugins/${id}/activate`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['plugins'] });
      toast.success(t('cms.plugins.activated'));
    },
    onError: () => toast.error(t('cms.plugins.errorActivating')),
  });

  const deactivateMutation = useMutation({
    mutationFn: (id: string) => api.post(`/api/v1/plugins/${id}/deactivate`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['plugins'] });
      toast.success(t('cms.plugins.deactivated'));
    },
    onError: () => toast.error(t('cms.plugins.errorDeactivating')),
  });

  const uninstallMutation = useMutation({
    mutationFn: (id: string) => api.delete(`/api/v1/plugins/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['plugins'] });
      toast.success(t('cms.plugins.uninstalled'));
    },
    onError: () => toast.error(t('cms.plugins.errorUninstalling')),
  });

  const buildMutation = useMutation({
    mutationFn: (id: string) => api.post(`/api/v1/plugins/${id}/build`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['plugins'] });
      toast.success(t('cms.plugins.buildStarted'));
    },
    onError: () => toast.error(t('cms.plugins.buildError')),
  });

  return (
    <div className="container mx-auto px-4 py-6">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-3xl font-bold">Plugins</h1>
          <p className="text-muted-foreground">{t('cms.plugins.manage')}</p>
        </div>
        <div className="flex items-center gap-2">
          <Button onClick={() => setShowInstallModal(true)} className="btn btn-primary">
            <Plus className="h-4 w-4 mr-2" />
            {t('cms.plugins.install')}
          </Button>
        </div>
      </div>

      {/* Plugins List */}
      <div className="space-y-4">
        {isLoading ? (
          Array.from({ length: 5 }).map((_, i) => <PluginCardSkeleton key={i} />)
        ) : data?.data.map(plugin => (
          <PluginCard
            key={plugin.id}
            plugin={plugin}
            onActivate={() => activateMutation.mutate(plugin.id)}
            onDeactivate={() => deactivateMutation.mutate(plugin.id)}
            onUninstall={() => confirm({
              title: t('cms.plugins.uninstallConfirmTitle'),
              description: t('plugins.uninstallConfirm', { name: plugin.name }),
              variant: 'destructive',
              onConfirm: () => uninstallMutation.mutate(plugin.id),
            })}
            onBuild={() => buildMutation.mutate(plugin.id)}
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

      {/* Install Modal */}
      <Dialog open={showInstallModal} onOpenChange={setShowInstallModal}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>{t('cms.plugins.install')}</DialogTitle>
          </DialogHeader>

          <div className="space-y-4">
              <div>
                <Label htmlFor="source">{t('cms.plugins.installSource')}</Label>
                <Input
                  id="source"
                  value={installSource}
                  onChange={e => setInstallSource(e.target.value)}
                  placeholder={t('cms.plugins.examplePath')}
                  className="mt-1"
                />
                <p className="text-xs text-muted-foreground mt-1">
                  {t('cms.plugins.installSourceHint')}
                </p>
              </div>
              
              <div>
                <Label htmlFor="version">{t('cms.plugins.installVersion')}</Label>
                <Input
                  id="version"
                  value={installVersion}
                  onChange={e => setInstallVersion(e.target.value)}
                  placeholder={t('cms.plugins.optionalVersion')}
                  className="mt-1"
                />
                <p className="text-xs text-muted-foreground mt-1">
                  {t('cms.plugins.installVersionHint')}
                </p>
              </div>
              
              <div className="flex justify-end gap-2 pt-2">
                <Button variant="outline" onClick={() => setShowInstallModal(false)}>
                  {t('cms.common.cancel')}
                </Button>
                <Button 
                  onClick={handleInstall} 
                  disabled={isInstalling || !installSource.trim()}
                >
                  {isInstalling ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin mr-2" />
                      {t('cms.common.loading')}
                    </>
                  ) : (
                    t('cms.plugins.install')
                  )}
                </Button>
              </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function PluginCard({ plugin, onActivate, onDeactivate, onUninstall, onBuild }: {
  plugin: Plugin;
  onActivate: () => void;
  onDeactivate: () => void;
  onUninstall: () => void;
  onBuild: () => void;
}) {
  const { t } = useTranslation();
  const hasIssues = plugin.status === 'INSTALLED' && !plugin.enabled;

  return (
    <Card className={hasIssues ? 'border-destructive/50' : ''}>
      <CardContent className="p-4">
        <div className="flex items-start justify-between">
          <div className="flex items-center gap-4">
            <div className="p-3 rounded-lg bg-primary/10">
              <PluginIcon name={getSidebarIconName(plugin.manifest)} />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="font-semibold">{plugin.name}</h3>
                <Badge variant={plugin.enabled ? 'default' : 'secondary'}>
                  {plugin.enabled ? t('cms.common.active') : t('cms.common.inactive')}
                </Badge>
                {plugin.isSystem && <Badge variant="secondary">{t('cms.plugins.system')}</Badge>}
              </div>
              <p className="text-sm text-muted-foreground">{plugin.description || t('cms.plugins.noDescription')}</p>
              <div className="flex items-center gap-4 text-xs text-muted-foreground mt-2">
                <span>v{plugin.version}</span>
                <span>{t('plugins.by', { author: String(plugin.manifest?.author || t('cms.common.unknown')) })}</span>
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
                {plugin.enabled ? (
                  <DropdownMenuItem onClick={onDeactivate}>
                    <Plug className="h-4 w-4 mr-2" />
                    {t('cms.plugins.deactivate')}
                  </DropdownMenuItem>
                ) : (
                  <DropdownMenuItem onClick={onActivate}>
                    <Check className="h-4 w-4 mr-2" />
                    {t('cms.plugins.activate')}
                  </DropdownMenuItem>
                )}
                <DropdownMenuItem onClick={onBuild}>
                  <Zap className="h-4 w-4 mr-2" />
                  {t('cms.plugins.buildAdmin')}
                </DropdownMenuItem>
                {!plugin.isSystem && (
                  <DropdownMenuItem onClick={onUninstall} className="text-destructive">
                    <Trash2 className="h-4 w-4 mr-2" />
                    {t('cms.plugins.uninstall')}
                  </DropdownMenuItem>
                )}
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>

        {/* Details */}
        <div className="mt-4 pt-4 border-t grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
          <div>
            <p className="text-muted-foreground">{t('cms.common.status')}</p>
            <p className="font-medium">{plugin.status}</p>
          </div>
          <div>
            <p className="text-muted-foreground">{t('cms.plugins.dependencies')}</p>
            <p className="font-medium">{plugin.dependencies?.length || 0}</p>
          </div>
          <div>
            <p className="text-muted-foreground">{t('cms.plugins.slots')}</p>
            <p className="font-medium">{plugin.slots?.length || 0}</p>
          </div>
          <div>
            <p className="text-muted-foreground">{t('cms.common.updated')}</p>
            <p className="font-medium">{new Date(plugin.updatedAt).toLocaleDateString()}</p>
          </div>
        </div>

        {/* Compatibility Warning */}
        {Boolean(plugin.compatibility?.cms) && (
          <Alert variant="warning" className="mt-4">
            <AlertTriangle className="h-4 w-4" />
            <AlertTitle>{t('cms.plugins.compatibility')}</AlertTitle>
            <AlertDescription>{String(plugin.compatibility.cms)}</AlertDescription>
          </Alert>
        )}
      </CardContent>
      </Card>
    );
  }
function PluginCardSkeleton() {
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