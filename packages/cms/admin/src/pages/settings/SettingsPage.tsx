import { useEffect, useState } from 'react';
import { Save, Globe, Database, Image, Shield, Search, Bell, Palette, Languages, Key, Trash2, ArrowRight } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Label } from '@/components/ui/label';
import { Separator } from '@/components/ui/separator';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { useToast } from '@/hooks/useToast';
import { cn } from '@/lib/utils';
import { StorageSettings } from '@/components/settings/StorageSettings';
import { MediaMigration } from '@/components/media/MediaMigration';

interface Settings {
  site_title: string;
  site_tagline: string;
  site_url: string;
  admin_url: string;
  default_locale: string;
  active_locales: string[];
  locale_in_url: boolean;
  timezone: string;
  date_format: string;
  time_format: string;
  posts_per_page: number;
  max_file_size: number;
  image_optimization: boolean;
  active_theme: string;
  theme_config: Record<string, unknown>;
  seo: {
    enabled: boolean;
    includeLocaleInUrl: boolean;
    defaultChangefreq: string;
    defaultPriority: number;
    excludedContentTypes: string[];
    excludedTaxonomies: string[];
    maxUrlsPerSitemap: number;
    pingSearchEngines: boolean;
  };
  robots: {
    rules: Array<{ userAgent: string; allow: string[]; disallow: string[] }>;
    sitemap: string;
  };
}

const tabs = [
  { id: 'general', label: 'Geral', icon: Globe },
  { id: 'reading', label: 'Leitura', icon: BookOpen },
  { id: 'writing', label: 'Escrita', icon: Edit2 },
  { id: 'media', label: 'Mídia', icon: Image },
  { id: 'i18n', label: 'Idiomas', icon: Languages },
  { id: 'seo', label: 'SEO', icon: Search },
  { id: 'security', label: 'Segurança', icon: Shield },
];

function BookOpen({ className }: { className?: string }) {
  return (
    <svg className={className} xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z" />
      <path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z" />
    </svg>
  );
}

function Edit2({ className }: { className?: string }) {
  return (
    <svg className={className} xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
      <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
    </svg>
  );
}

export function SettingsPage() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [activeTab, setActiveTab] = useState('general');
  const [settings, setSettings] = useState<Partial<Settings>>({});

  const { data: fetchedSettings, isLoading } = useQuery({
    queryKey: ['settings'],
    queryFn: async () => {
      const response = await api.get('/api/v1/settings');
      const data = response.data.data || [];
      const settingsMap: Partial<Settings> = {};
      for (const item of data) {
        (settingsMap as any)[item.optionKey] = item.optionValue;
      }
      return settingsMap;
    },
  });

  useEffect(() => {
    if (fetchedSettings) {
      setSettings(fetchedSettings);
    }
  }, [fetchedSettings]);

  const saveMutation = useMutation({
    mutationFn: async (data: Partial<Settings>) => {
      const updates = Object.entries(data).map(([key, value]) => ({ optionKey: key, optionValue: value }));
      await api.patch('/api/v1/settings/bulk', { options: updates });
      return data;
    },
    onSuccess: (data) => {
      setSettings(prev => ({ ...prev, ...data }));
      queryClient.invalidateQueries({ queryKey: ['settings'] });
      toast.success('Configurações salvas');
    },
    onError: () => toast.error('Erro ao salvar'),
  });

  const handleSave = () => {
    saveMutation.mutate(settings);
  };

  const handleChange = (key: string, value: unknown) => {
    setSettings(prev => ({ ...prev, [key]: value }));
  };

  if (isLoading) {
    return (
      <div className="container mx-auto px-4 py-6">
        <div className="flex items-center justify-center h-64">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
        </div>
      </div>
    );
  }

  return (
    <div className="container mx-auto px-4 py-6">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-3xl font-bold">Configurações</h1>
          <p className="text-muted-foreground">Gerencie as configurações do seu site</p>
        </div>
        <Button onClick={handleSave} disabled={saveMutation.isPending} className="btn btn-primary">
          <Save className="h-4 w-4 mr-2" />
          {saveMutation.isPending ? 'Salvando...' : 'Salvar Alterações'}
        </Button>
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-6">
        <TabsList className="grid w-full grid-cols-7">
          {tabs.map(tab => (
            <TabsTrigger key={tab.id} value={tab.id} className="flex items-center gap-2">
              <tab.icon className="h-4 w-4" />
              {tab.label}
            </TabsTrigger>
          ))}
        </TabsList>

        {/* General */}
        <TabsContent value="general" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Globe className="h-4 w-4" />
                Informações do Site
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-4 md:grid-cols-2">
                <div>
                  <Label htmlFor="site_title">Título do Site</Label>
                  <Input
                    id="site_title"
                    value={settings.site_title || ''}
                    onChange={e => handleChange('site_title', e.target.value)}
                    placeholder="Meu Site"
                  />
                </div>
                <div>
                  <Label htmlFor="site_url">URL do Site</Label>
                  <Input
                    id="site_url"
                    type="url"
                    value={settings.site_url || ''}
                    onChange={e => handleChange('site_url', e.target.value)}
                    placeholder="https://meusite.com"
                  />
                </div>
                <div>
                  <Label htmlFor="site_tagline">Slogan / Descrição</Label>
                  <Input
                    id="site_tagline"
                    value={settings.site_tagline || ''}
                    onChange={e => handleChange('site_tagline', e.target.value)}
                    placeholder="Descrição curta do site"
                  />
                </div>
                <div>
                  <Label htmlFor="admin_url">URL do Admin</Label>
                  <Input
                    id="admin_url"
                    value={settings.admin_url || '/admin'}
                    onChange={e => handleChange('admin_url', e.target.value)}
                    placeholder="/admin"
                  />
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Shield className="h-4 w-4" />
                Segurança
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-4 md:grid-cols-2">
                <div>
                  <Label htmlFor="timezone">Fuso Horário</Label>
                  <Select value={settings.timezone || 'UTC'} onValueChange={v => handleChange('timezone', v)}>
                    <SelectTrigger>
                      <SelectValue placeholder="UTC" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="UTC">UTC</SelectItem>
                      <SelectItem value="America/Sao_Paulo">America/Sao_Paulo (BRT)</SelectItem>
                      <SelectItem value="America/New_York">America/New_York (EST)</SelectItem>
                      <SelectItem value="Europe/London">Europe/London (GMT)</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label htmlFor="date_format">Formato de Data</Label>
                  <Select value={settings.date_format || 'DD/MM/YYYY'} onValueChange={v => handleChange('date_format', v)}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="DD/MM/YYYY">DD/MM/YYYY</SelectItem>
                      <SelectItem value="MM/DD/YYYY">MM/DD/YYYY</SelectItem>
                      <SelectItem value="YYYY-MM-DD">YYYY-MM-DD</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label htmlFor="time_format">Formato de Hora</Label>
                  <Select value={settings.time_format || 'HH:mm'} onValueChange={v => handleChange('time_format', v)}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="HH:mm">HH:mm (24h)</SelectItem>
                      <SelectItem value="hh:mm a">hh:mm a (12h)</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label htmlFor="posts_per_page">Itens por Página</Label>
                  <Input
                    id="posts_per_page"
                    type="number"
                    min={1}
                    max={100}
                    value={settings.posts_per_page || 10}
                    onChange={e => handleChange('posts_per_page', parseInt(e.target.value))}
                  />
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Reading */}
        <TabsContent value="reading" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <BookOpen className="h-4 w-4" />
                Configurações de Leitura
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <Label htmlFor="home_page_id">Página Inicial</Label>
                <Select>
                  <SelectTrigger>
                    <SelectValue placeholder="Selecione uma página" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="">Últimos Posts</SelectItem>
                    <SelectItem value="page-1">Página Exemplo</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label htmlFor="posts_per_page_feed">Posts no Feed RSS</Label>
                <Input type="number" min={1} max={50} value={10} onChange={e => handleChange('posts_per_page_feed', parseInt(e.target.value))} />
              </div>
              <div className="flex items-center gap-2">
                <Switch id="full_feed" checked={true} onCheckedChange={v => handleChange('full_feed', v)} />
                <Label htmlFor="full_feed">Incluir conteúdo completo no feed RSS</Label>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Writing */}
        <TabsContent value="writing" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Edit2 className="h-4 w-4" />
                Configurações de Escrita
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <Label htmlFor="default_editor">Editor Padrão</Label>
                <Select value="tipTap" onValueChange={v => handleChange('default_editor', v)}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="tipTap">TipTap (Rich Text)</SelectItem>
                    <SelectItem value="markdown">Markdown</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="flex items-center gap-2">
                <Switch id="auto_save" checked={true} onCheckedChange={v => handleChange('auto_save', v)} />
                <Label htmlFor="auto_save">Salvamento automático (a cada 30 segundos)</Label>
              </div>
              <div className="flex items-center gap-2">
                <Switch id="revisions" checked={true} onCheckedChange={v => handleChange('revisions', v)} />
                <Label htmlFor="revisions">Habilitar revisões</Label>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Media */}
        <TabsContent value="media" className="space-y-6">
          <StorageSettings />
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Image className="h-4 w-4" />
                Configurações de Mídia
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <Label htmlFor="max_file_size">Tamanho Máximo (MB)</Label>
                <Input type="number" min={1} max={500} value={settings.max_file_size ?? 50} onChange={e => handleChange('max_file_size', parseInt(e.target.value))} />
              </div>
              <div className="flex items-center gap-2">
                <Switch id="image_optimization" checked={settings.image_optimization ?? true} onCheckedChange={v => handleChange('image_optimization', v)} />
                <Label htmlFor="image_optimization">Otimizar imagens automaticamente</Label>
              </div>
            </CardContent>
          </Card>

          <MediaMigration />
        </TabsContent>

        {/* i18n */}
        <TabsContent value="i18n" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Languages className="h-4 w-4" />
                Internacionalização
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-4 md:grid-cols-3">
                <div>
                  <Label htmlFor="default_locale">Locale Padrão</Label>
                  <Select value="pt-BR" onValueChange={v => handleChange('default_locale', v)}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="pt-BR">Português (Brasil)</SelectItem>
                      <SelectItem value="en">English</SelectItem>
                      <SelectItem value="es-ES">Español</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label>Locales Ativos</Label>
                  <div className="mt-2 grid max-h-40 gap-2 overflow-y-auto rounded-md border p-3 md:grid-cols-2">
                    {['pt-BR', 'en', 'es-ES', 'fr-FR', 'de-DE', 'it-IT', 'pt-PT', 'ru-RU', 'zh-CN', 'ja-JP', 'ko-KR', 'ar-SA', 'he-IL', 'fa-IR'].map((code) => {
                      const active = Array.isArray(settings.active_locales) ? settings.active_locales : ['pt-BR', 'en'];
                      return (
                        <label key={code} className="flex items-center gap-2 text-sm">
                          <input
                            type="checkbox"
                            className="rounded border-input"
                            checked={active.includes(code)}
                            onChange={(e) => {
                              const next = e.target.checked
                                ? [...active, code]
                                : active.filter((item) => item !== code);
                              handleChange('active_locales', next);
                            }}
                          />
                          {code}
                        </label>
                      );
                    })}
                  </div>
                </div>
                <div className="flex items-center pt-6 gap-2">
                  <Switch id="locale_in_url" checked={true} onCheckedChange={v => handleChange('locale_in_url', v)} />
                  <Label htmlFor="locale_in_url">Incluir locale na URL</Label>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* SEO */}
        <TabsContent value="seo" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Search className="h-4 w-4" />
                Configurações de SEO
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center gap-2">
                <Switch id="seo_enabled" checked={true} onCheckedChange={v => handleChange('seo.enabled', v)} />
                <Label htmlFor="seo_enabled">Habilitar SEO automático</Label>
              </div>
              <div className="flex items-center gap-2">
                <Switch id="locale_in_url_seo" checked={true} onCheckedChange={v => handleChange('seo.includeLocaleInUrl', v)} />
                <Label htmlFor="locale_in_url_seo">Incluir locale nas URLs do sitemap</Label>
              </div>
              <div className="grid gap-4 md:grid-cols-2">
                <div>
                  <Label htmlFor="default_changefreq">Changefreq Padrão</Label>
                  <Select value="weekly" onValueChange={v => handleChange('seo.defaultChangefreq', v)}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="always">Sempre</SelectItem>
                      <SelectItem value="daily">Diário</SelectItem>
                      <SelectItem value="weekly">Semanal</SelectItem>
                      <SelectItem value="monthly">Mensal</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label htmlFor="default_priority">Priority Padrão</Label>
                  <Input type="number" step="0.1" min={0} max={1} value={0.5} onChange={e => handleChange('seo.defaultPriority', parseFloat(e.target.value))} />
                </div>
              </div>
              <div>
                <Label htmlFor="ping_search_engines">Notificar buscadores (Google/Bing) ao gerar sitemap</Label>
                <Switch id="ping_search_engines" checked={true} onCheckedChange={v => handleChange('seo.pingSearchEngines', v)} />
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Security */}
        <TabsContent value="security" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Shield className="h-4 w-4" />
                Segurança Avançada
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center gap-2">
                <Switch id="two_factor" checked={false} onCheckedChange={v => handleChange('two_factor', v)} />
                <Label htmlFor="two_factor">Autenticação de dois fatores (2FA)</Label>
              </div>
              <div className="flex items-center gap-2">
                <Switch id="login_notifications" checked={true} onCheckedChange={v => handleChange('login_notifications', v)} />
                <Label htmlFor="login_notifications">Notificar por e-mail em novos logins</Label>
              </div>
              <div>
                <Label htmlFor="session_timeout">Tempo de Sessão (minutos)</Label>
                <Input type="number" min={5} max={1440} value={60} onChange={e => handleChange('session_timeout', parseInt(e.target.value))} />
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}