import { useState } from 'react';
import { MoreHorizontal, Trash2, Check, Download, Upload, Eye, Palette, Settings, RotateCcw } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Textarea } from '@/components/ui/textarea';
import { Skeleton } from '@/components/ui/skeleton';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { useToast } from '@/hooks/useToast';
import { useConfirm } from '@/hooks/useConfirm';
import { useTranslation } from '@/hooks/useTranslation';

interface Theme {
  id: string;
  name: string;
  slug: string;
  version?: string;
  status: 'INSTALLED' | 'ACTIVE' | 'INACTIVE';
  engine: string;
  config: Record<string, unknown>;
  manifest: Record<string, unknown>;
  build: Record<string, unknown>;
  activatedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

interface ThemeListResponse {
  data: Theme[];
  pagination: { page: number; limit: number; total: number; totalPages: number };
}

export function ThemesPage() {
  const { t } = useTranslation();
  const [page, setPage] = useState(1);
  const [configTheme, setConfigTheme] = useState<Theme | null>(null);
  const [configText, setConfigText] = useState('');
  const [configError, setConfigError] = useState<string | null>(null);
  const [configLoading, setConfigLoading] = useState(false);
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const { confirm } = useConfirm();

  const { data, isLoading } = useQuery({
    queryKey: ['themes', page],
    queryFn: async () => {
      const params = new URLSearchParams({ page: page.toString(), limit: '20' });
      const response = await api.get(`/api/v1/themes?${params}`);
      return response.data as ThemeListResponse;
    },
  });

  const syncMutation = useMutation({
    mutationFn: () => api.post('/api/v1/themes/sync'),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['themes'] });
      toast.success(t('cms.themes.synced'));
    },
    onError: () => toast.error(t('cms.themes.errorSyncing')),
  });

  const activateMutation = useMutation({
    mutationFn: (id: string) => api.post(`/api/v1/themes/${id}/activate`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['themes'] });
      toast.success(t('cms.themes.activated'));
    },
    onError: () => toast.error(t('cms.themes.errorActivating')),
  });

  const deactivateMutation = useMutation({
    mutationFn: (id: string) => api.post(`/api/v1/themes/${id}/deactivate`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['themes'] });
      toast.success(t('cms.themes.deactivated'));
    },
    onError: () => toast.error(t('cms.themes.errorDeactivating')),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => api.delete(`/api/v1/themes/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['themes'] });
      toast.success(t('cms.themes.removed'));
    },
    onError: () => toast.error(t('cms.common.failedToRemove')),
  });

  const exportMutation = useMutation({
    mutationFn: (id: string) => api.get(`/api/v1/themes/${id}/config/export`),
    onSuccess: (data) => {
      const config = data.data.config ?? {};
      const blob = new Blob([JSON.stringify(config, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${config.slug || 'theme'}-config.json`;
      a.click();
      URL.revokeObjectURL(url);
      toast.success(t('cms.themes.exported'));
    },
    onError: () => toast.error(t('cms.themes.errorExporting')),
  });

  const importMutation = useMutation({
    mutationFn: ({ id, config }: { id: string; config: Record<string, unknown> }) =>
      api.post(`/api/v1/themes/${id}/config/import`, { config }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['themes'] });
      queryClient.invalidateQueries({ queryKey: ['theme-config-history'] });
    },
    onError: () => toast.error(t('cms.themes.failedToSaveConfig')),
  });

  const previewMutation = useMutation({
    mutationFn: (id: string) => api.post(`/api/v1/themes/${id}/preview-token`),
    onSuccess: (data) => {
      window.open(data.data.url, '_blank');
    },
    onError: () => toast.error(t('cms.themes.failedToGeneratePreview')),
  });

  const openConfig = async (theme: Theme) => {
    setConfigTheme(theme);
    setConfigText('');
    setConfigError(null);
    setConfigLoading(true);
    try {
      const response = await api.get(`/api/v1/themes/${theme.id}/config/export`);
      setConfigText(JSON.stringify(response.data.config ?? {}, null, 2));
    } catch {
      setConfigError(t('cms.themes.couldNotLoadConfig'));
    } finally {
      setConfigLoading(false);
    }
  };

  const saveConfig = () => {
    if (!configTheme) return;
    let parsed: unknown;
    try {
      parsed = JSON.parse(configText || '{}');
    } catch {
      setConfigError(t('cms.themes.invalidJson'));
      return;
    }
    if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed)) {
      setConfigError(t('cms.themes.configMustBeJson'));
      return;
    }
    setConfigError(null);
    importMutation.mutate(
      { id: configTheme.id, config: parsed as Record<string, unknown> },
      {
        onSuccess: () => {
          toast.success(t('cms.themes.configSaved'));
          setConfigTheme(null);
          setConfigText('');
        },
      }
    );
  };

  const importConfigFile = async (theme: Theme, file: File) => {
    try {
      const parsed = JSON.parse(await file.text());
      if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed)) {
        toast.error(t('cms.themes.fileMustContainJson'));
        return;
      }
      importMutation.mutate(
        { id: theme.id, config: parsed as Record<string, unknown> },
        {
          onSuccess: () => toast.success(t('cms.themes.imported')),
          onError: () => toast.error(t('cms.themes.invalidJsonFile')),
        }
      );
    } catch {
      toast.error(t('cms.themes.invalidJsonFile'));
    }
  };

  return (
    <div className="container mx-auto px-4 py-6">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-3xl font-bold">{t('cms.themes.title')}</h1>
          <p className="text-muted-foreground">{t('cms.themes.manage')}</p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" onClick={() => syncMutation.mutate()} disabled={syncMutation.isPending}>
            <RotateCcw className="h-4 w-4 mr-2" />
            {t('cms.themes.sync')}
          </Button>
        </div>
      </div>

      {/* Themes Grid */}
      <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
        {isLoading ? (
          Array.from({ length: 6 }).map((_, i) => (
            <ThemeCardSkeleton key={i} />
          ))
        ) : data?.data.map(theme => (
          <ThemeCard
            key={theme.id}
            theme={theme}
            t={t}
            onActivate={() => activateMutation.mutate(theme.id)}
            onDeactivate={() => deactivateMutation.mutate(theme.id)}
            onDelete={() => confirm({
              title: t('themes.removeTheme', { name: theme.name }),
              description: t('themes.deleteConfirm', { name: theme.name }),
              variant: 'destructive',
              onConfirm: () => deleteMutation.mutate(theme.id),
            })}
            onExport={() => exportMutation.mutate(theme.id)}
            onImport={(file: File) => void importConfigFile(theme, file)}
            onPreview={() => previewMutation.mutate(theme.id)}
            onConfig={() => void openConfig(theme)}
          />
        ))}
      </div>

      {/* Theme Config Modal */}
      <Dialog open={!!configTheme} onOpenChange={(open) => { if (!open) setConfigTheme(null); }}>
        {configTheme && (
        <DialogContent className="max-w-3xl p-0 gap-0">
          <DialogHeader className="p-6 border-b">
            <DialogTitle>{t('cms.themes.configuration')}</DialogTitle>
            <DialogDescription>{configTheme.name} ({configTheme.slug})</DialogDescription>
          </DialogHeader>
            <div className="p-6 space-y-3 overflow-y-auto">
              {configLoading ? (
                <p className="text-sm text-muted-foreground">{t('cms.themes.loadingConfig')}</p>
              ) : (
                <>
                  <Textarea
                    value={configText}
                    onChange={(e) => setConfigText(e.target.value)}
                    rows={18}
                    spellCheck={false}
                    className="font-mono text-sm"
                  />
                  {configError && <p className="text-sm text-destructive">{configError}</p>}
                  <p className="text-xs text-muted-foreground">
                    {t('cms.themes.changesCreateSnapshot')}
                  </p>
                </>
              )}
            </div>
            <div className="p-6 border-t flex justify-end gap-2">
              <Button variant="outline" onClick={() => setConfigTheme(null)}>
                {t('cms.common.cancel')}
              </Button>
              <Button
                onClick={saveConfig}
                disabled={configLoading || importMutation.isPending}
              >
                {importMutation.isPending ? t('cms.themes.saving') : t('cms.themes.saveConfig')}
              </Button>
            </div>
        </DialogContent>
        )}
      </Dialog>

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

function ThemeCard({ theme, t, onActivate, onDeactivate, onDelete, onExport, onImport, onPreview, onConfig }: {
  theme: Theme;
  t: (key: string, params?: Record<string, string | number>) => string;
  onActivate: () => void;
  onDeactivate: () => void;
  onDelete: () => void;
  onExport: () => void;
  onImport: (file: File) => void;
  onPreview: () => void;
  onConfig: () => void;
}) {
  const [importOpen, setImportOpen] = useState(false);
  const [importFile, setImportFile] = useState<File | null>(null);

  const isActive = theme.status === 'ACTIVE';

  return (
    <Card className={isActive ? 'ring-2 ring-primary' : ''}>
      <div className="relative">
        <div className="aspect-video bg-muted relative overflow-hidden">
          {theme.manifest?.screenshot ? (
            <img src={theme.manifest.screenshot as string} alt={theme.name} className="w-full h-full object-cover" />
          ) : (
            <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-primary/10 to-primary/5">
              <Palette className="h-16 w-16 text-primary/30" />
            </div>
          )}
          {isActive && (
            <div className="absolute top-2 right-2">
              <Badge className="bg-primary text-primary-foreground">{t('cms.themes.active')}</Badge>
            </div>
          )}
        </div>
        <CardContent className="p-4 space-y-4">
          <div className="flex items-start justify-between">
            <div>
              <h3 className="font-semibold">{theme.name}</h3>
              <p className="text-sm text-muted-foreground">{theme.slug}</p>
              <p className="text-xs text-muted-foreground">v{theme.version || '1.0.0'} • {theme.engine}</p>
            </div>
            <Badge variant={isActive ? 'default' : 'secondary'}>
              {isActive ? t('cms.themes.active') : t('cms.themes.inactive')}
            </Badge>
          </div>

          <div className="flex items-center gap-2 pt-2 border-t">
            <Button variant="outline" size="sm" onClick={onPreview} className="flex-1">
              <Eye className="h-4 w-4 mr-1" />
              {t('cms.themes.preview')}
            </Button>
            <Button variant="outline" size="sm" onClick={onConfig} className="flex-1">
              <Settings className="h-4 w-4 mr-1" />
              {t('cms.themes.config')}
            </Button>
          </div>

          <div className="flex items-center gap-2">
            {isActive ? (
              <Button variant="outline" size="sm" onClick={onDeactivate} className="flex-1">
                {t('cms.themes.deactivate')}
              </Button>
            ) : (
              <Button size="sm" onClick={onActivate} className="flex-1">
                <Check className="h-4 w-4 mr-1" />
                {t('cms.themes.activate')}
              </Button>
            )}
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="sm" className="h-8 w-8 p-0">
                  <MoreHorizontal className="h-4 w-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem onClick={onExport}>
                  <Download className="h-4 w-4 mr-2" />
                  {t('cms.themes.exportConfig')}
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => setImportOpen(true)}>
                  <Upload className="h-4 w-4 mr-2" />
                  {t('cms.themes.importConfig')}
                </DropdownMenuItem>
                <DropdownMenuItem onClick={onDelete} className="text-destructive">
                  <Trash2 className="h-4 w-4 mr-2" />
                  {t('cms.themes.delete')}
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </CardContent>

        <Dialog open={importOpen} onOpenChange={setImportOpen}>
          <DialogContent className="max-w-md">
            <DialogHeader>
              <DialogTitle>{t('cms.themes.importConfiguration')}</DialogTitle>
            </DialogHeader>
            <div className="space-y-4">
                <p className="text-sm text-muted-foreground">
                  {t('cms.themes.importDescription')}
                </p>
                <input
                  type="file"
                  accept="application/json,.json"
                  onChange={(e) => setImportFile(e.target.files?.[0] ?? null)}
                  className="block w-full text-sm"
                />
              </div>
              <div className="p-6 border-t flex justify-end gap-2">
                <Button variant="outline" onClick={() => setImportOpen(false)}>
                  {t('cms.common.cancel')}
                </Button>
                <Button
                  disabled={!importFile}
                  onClick={() => {
                    if (!importFile) return;
                    onImport(importFile);
                    setImportFile(null);
                    setImportOpen(false);
                  }}
                >
                  {t('cms.themes.import')}
                </Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>
    </Card>
  );
}

function ThemeCardSkeleton() {
  return (
    <Card>
      <Skeleton className="aspect-video rounded-t-lg" />
      <CardContent className="p-4 space-y-3">
        <Skeleton className="h-4 w-3/4" />
        <Skeleton className="h-3 w-1/2" />
        <div className="flex gap-2">
          <Skeleton className="h-8 flex-1" />
          <Skeleton className="h-8 w-20" />
        </div>
      </CardContent>
    </Card>
  );
}
