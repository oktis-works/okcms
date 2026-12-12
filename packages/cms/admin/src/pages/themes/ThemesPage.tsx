import { useState } from 'react';
import { MoreHorizontal, Trash2, Check, Download, Upload, Eye, Palette, Settings, RotateCcw, X } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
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
      toast.success('Temas sincronizados');
    },
    onError: () => toast.error('Erro ao sincronizar'),
  });

  const activateMutation = useMutation({
    mutationFn: (id: string) => api.post(`/api/v1/themes/${id}/activate`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['themes'] });
      toast.success('Tema ativado');
    },
    onError: () => toast.error('Erro ao ativar'),
  });

  const deactivateMutation = useMutation({
    mutationFn: (id: string) => api.post(`/api/v1/themes/${id}/deactivate`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['themes'] });
      toast.success('Tema desativado');
    },
    onError: () => toast.error('Erro ao desativar'),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => api.delete(`/api/v1/themes/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['themes'] });
      toast.success('Tema removido');
    },
    onError: () => toast.error('Erro ao remover'),
  });

  const exportMutation = useMutation({
    mutationFn: (id: string) => api.get(`/api/v1/themes/${id}/config/export`),
    onSuccess: (data) => {
      const blob = new Blob([JSON.stringify(data.data.config, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${data.data.config?.slug || 'theme'}-config.json`;
      a.click();
      URL.revokeObjectURL(url);
      toast.success('Configuração exportada');
    },
    onError: () => toast.error('Erro ao exportar'),
  });

  const importMutation = useMutation({
    mutationFn: ({ id, config }: { id: string; config: Record<string, unknown> }) =>
      api.post(`/api/v1/themes/${id}/config/import`, { config }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['themes'] });
      queryClient.invalidateQueries({ queryKey: ['theme-config-history'] });
    },
    onError: () => toast.error('Erro ao salvar configuração'),
  });

  const previewMutation = useMutation({
    mutationFn: (id: string) => api.post(`/api/v1/themes/${id}/preview-token`),
    onSuccess: (data) => {
      window.open(data.data.url, '_blank');
    },
    onError: () => toast.error('Erro ao gerar preview'),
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
      setConfigError('Não foi possível carregar a configuração do tema');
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
      setConfigError('JSON inválido: corrija a sintaxe antes de salvar');
      return;
    }
    if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed)) {
      setConfigError('A configuração deve ser um objeto JSON');
      return;
    }
    setConfigError(null);
    importMutation.mutate(
      { id: configTheme.id, config: parsed as Record<string, unknown> },
      {
        onSuccess: () => {
          toast.success('Configuração salva');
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
        toast.error('O arquivo deve conter um objeto JSON');
        return;
      }
      importMutation.mutate(
        { id: theme.id, config: parsed as Record<string, unknown> },
        { onSuccess: () => toast.success('Configuração importada') }
      );
    } catch {
      toast.error('Arquivo JSON inválido');
    }
  };

  return (
    <div className="container mx-auto px-4 py-6">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-3xl font-bold">Temas</h1>
          <p className="text-muted-foreground">Gerencie os temas do seu site</p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" onClick={() => syncMutation.mutate()} disabled={syncMutation.isPending}>
            <RotateCcw className="h-4 w-4 mr-2" />
            Sincronizar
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
            onActivate={() => activateMutation.mutate(theme.id)}
            onDeactivate={() => deactivateMutation.mutate(theme.id)}
            onDelete={() => confirm({
              title: 'Remover tema',
              description: `Tem certeza que deseja remover "${theme.name}"?`,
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
      {configTheme && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50">
          <div className="bg-background rounded-lg shadow-xl max-w-3xl w-full max-h-[90vh] flex flex-col">
            <div className="p-6 border-b flex items-center justify-between">
              <div>
                <h2 className="text-xl font-bold">Configuração do tema</h2>
                <p className="text-sm text-muted-foreground">
                  {configTheme.name} ({configTheme.slug})
                </p>
              </div>
              <Button variant="ghost" size="sm" onClick={() => setConfigTheme(null)}>
                <X className="h-4 w-4" />
              </Button>
            </div>
            <div className="p-6 space-y-3 overflow-y-auto">
              {configLoading ? (
                <p className="text-sm text-muted-foreground">Carregando configuração…</p>
              ) : (
                <>
                  <textarea
                    value={configText}
                    onChange={(e) => setConfigText(e.target.value)}
                    rows={18}
                    spellCheck={false}
                    className="w-full p-3 border border-input bg-background rounded-lg font-mono text-sm"
                  />
                  {configError && <p className="text-sm text-destructive">{configError}</p>}
                  <p className="text-xs text-muted-foreground">
                    Alterações geram um snapshot no histórico de configuração do tema.
                  </p>
                </>
              )}
            </div>
            <div className="p-6 border-t flex justify-end gap-2">
              <Button variant="outline" onClick={() => setConfigTheme(null)}>
                {t('common.cancel')}
              </Button>
              <Button
                onClick={saveConfig}
                disabled={configLoading || importMutation.isPending}
              >
                {importMutation.isPending ? 'Salvando…' : 'Salvar configuração'}
              </Button>
            </div>
          </div>
        </div>
      )}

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

function ThemeCard({ theme, onActivate, onDeactivate, onDelete, onExport, onImport, onPreview, onConfig }: {
  theme: Theme;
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
              <Badge className="bg-primary text-primary-foreground">Ativo</Badge>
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
              {isActive ? 'Ativo' : theme.status}
            </Badge>
          </div>

          <div className="flex items-center gap-2 pt-2 border-t">
            <Button variant="outline" size="sm" onClick={onPreview} className="flex-1">
              <Eye className="h-4 w-4 mr-1" />
              Preview
            </Button>
            <Button variant="outline" size="sm" onClick={onConfig} className="flex-1">
              <Settings className="h-4 w-4 mr-1" />
              Config
            </Button>
          </div>

          <div className="flex items-center gap-2">
            {isActive ? (
              <Button variant="outline" size="sm" onClick={onDeactivate} className="flex-1">
                Desativar
              </Button>
            ) : (
              <Button size="sm" onClick={onActivate} className="flex-1">
                <Check className="h-4 w-4 mr-1" />
                Ativar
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
                  Exportar Config
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => setImportOpen(true)}>
                  <Upload className="h-4 w-4 mr-2" />
                  Importar Config
                </DropdownMenuItem>
                <DropdownMenuItem onClick={onDelete} className="text-destructive">
                  <Trash2 className="h-4 w-4 mr-2" />
                  Remover
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </CardContent>

        {importOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50">
            <div className="bg-background rounded-lg shadow-xl max-w-md w-full">
              <div className="p-6 border-b flex items-center justify-between">
                <h2 className="text-lg font-semibold">Importar configuração</h2>
                <Button variant="ghost" size="sm" onClick={() => setImportOpen(false)}>
                  <X className="h-4 w-4" />
                </Button>
              </div>
              <div className="p-6 space-y-4">
                <p className="text-sm text-muted-foreground">
                  Selecione um arquivo JSON exportado deste tema. A configuração atual será
                  registrada no histórico antes de ser substituída.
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
                  Cancelar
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
                  Importar
                </Button>
              </div>
            </div>
          </div>
        )}
      </div>
    </Card>
  );
}

function ThemeCardSkeleton() {
  return (
    <Card>
      <div className="aspect-video bg-muted animate-pulse rounded-t-lg" />
      <CardContent className="p-4 space-y-3">
        <div className="h-4 bg-muted animate-pulse rounded w-3/4" />
        <div className="h-3 bg-muted animate-pulse rounded w-1/2" />
        <div className="flex gap-2">
          <div className="h-8 bg-muted animate-pulse rounded flex-1" />
          <div className="h-8 bg-muted animate-pulse rounded w-20" />
        </div>
      </CardContent>
    </Card>
  );
}
