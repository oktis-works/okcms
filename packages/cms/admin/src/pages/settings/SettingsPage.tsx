import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Save, Globe, Image, Shield, Search, Languages, BookOpen, Edit } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Label } from '@/components/ui/label';

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { useToast } from '@/hooks/useToast';
import { useTranslation } from '@/hooks/useTranslation';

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
  // Optional security toggles; stored as plain settings keys.
  two_factor?: boolean;
  login_notifications?: boolean;
  session_timeout?: number;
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
  { id: 'general', label: 'settings.tabGeneral', icon: Globe },
  { id: 'reading', label: 'settings.tabReading', icon: BookOpen },
  { id: 'writing', label: 'settings.tabWriting', icon: Edit },
  { id: 'media', label: 'settings.tabMedia', icon: Image },
  { id: 'i18n', label: 'settings.tabI18n', icon: Languages },
  { id: 'seo', label: 'settings.tabSeo', icon: Search },
  { id: 'security', label: 'settings.tabSecurity', icon: Shield },
];

export function SettingsPage() {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [searchParams, setSearchParams] = useSearchParams();
  const requestedTab = searchParams.get('tab');
  const [activeTab, setActiveTab] = useState(
    requestedTab && tabs.some((tab) => tab.id === requestedTab) ? requestedTab : 'general'
  );

  // The sidebar links to `/settings?tab=security` and similar targets.
  useEffect(() => {
    if (requestedTab && tabs.some((tab) => tab.id === requestedTab) && requestedTab !== activeTab) {
      setActiveTab(requestedTab);
    }
  }, [requestedTab, activeTab]);

  const handleTabChange = (value: string) => {
    setActiveTab(value);
    setSearchParams({ tab: value }, { replace: true });
  };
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
      toast.success(t('settings.saved'));
    },
    onError: () => toast.error(t('common.failedToSave')),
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
          <h1 className="text-3xl font-bold">{t('settings.title')}</h1>
          <p className="text-muted-foreground">{t('settings.manage')}</p>
        </div>
        <Button onClick={handleSave} disabled={saveMutation.isPending} className="btn btn-primary">
          <Save className="h-4 w-4 mr-2" />
          {saveMutation.isPending ? t('settings.saving') : t('settings.saveChanges')}
        </Button>
      </div>

      <Tabs value={activeTab} onValueChange={handleTabChange} className="space-y-6">
        <TabsList className="grid w-full grid-cols-7">
          {tabs.map(tab => (
            <TabsTrigger key={tab.id} value={tab.id} className="flex items-center gap-2">
              <tab.icon className="h-4 w-4" />
              {t(tab.label)}
            </TabsTrigger>
          ))}
        </TabsList>

        {/* General */}
        <TabsContent value="general" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Globe className="h-4 w-4" />
                {t('settings.siteInfo')}
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-4 md:grid-cols-2">
                <div>
                  <Label htmlFor="site_title">{t('settings.siteTitle')}</Label>
                  <Input
                    id="site_title"
                    value={settings.site_title || ''}
                    onChange={e => handleChange('site_title', e.target.value)}
                    placeholder={t('settings.mySite')}
                  />
                </div>
                <div>
                  <Label htmlFor="site_url">{t('settings.siteUrl')}</Label>
                  <Input
                    id="site_url"
                    type="url"
                    value={settings.site_url || ''}
                    onChange={e => handleChange('site_url', e.target.value)}
                    placeholder={t('settings.siteUrlPlaceholder')}
                  />
                </div>
                <div>
                  <Label htmlFor="site_tagline">{t('settings.tagline')}</Label>
                  <Input
                    id="site_tagline"
                    value={settings.site_tagline || ''}
                    onChange={e => handleChange('site_tagline', e.target.value)}
                    placeholder={t('settings.taglinePlaceholder')}
                  />
                </div>
                <div>
                  <Label htmlFor="admin_url">{t('settings.adminUrl')}</Label>
                  <Input
                    id="admin_url"
                    value={settings.admin_url || '/admin'}
                    onChange={e => handleChange('admin_url', e.target.value)}
                    placeholder={t('settings.adminUrlPlaceholder')}
                  />
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Shield className="h-4 w-4" />
                {t('settings.security')}
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-4 md:grid-cols-2">
                <div>
                  <Label htmlFor="timezone">{t('settings.timezone')}</Label>
                  <Select value={settings.timezone || 'UTC'} onValueChange={v => handleChange('timezone', v)}>
                    <SelectTrigger>
                      <SelectValue placeholder={t('settings.utc')} />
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
                  <Label htmlFor="date_format">{t('settings.dateFormat')}</Label>
                  <Select value={settings.date_format || 'DD/MM/YYYY'} onValueChange={v => handleChange('date_format', v)}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="DD/MM/YYYY">{t('settings.dateFormatDDMMYYYY')}</SelectItem>
                      <SelectItem value="MM/DD/YYYY">{t('settings.dateFormatMMDDYYYY')}</SelectItem>
                      <SelectItem value="YYYY-MM-DD">{t('settings.dateFormatYYYYMMDD')}</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label htmlFor="time_format">{t('settings.timeFormat')}</Label>
                  <Select value={settings.time_format || 'HH:mm'} onValueChange={v => handleChange('time_format', v)}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="HH:mm">{t('settings.timeFormat24h')}</SelectItem>
                      <SelectItem value="hh:mm a">{t('settings.timeFormat12h')}</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label htmlFor="posts_per_page">{t('settings.itemsPerPage')}</Label>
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
                {t('settings.reading')}
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <Label htmlFor="home_page_id">{t('settings.homePage')}</Label>
                <Select>
                  <SelectTrigger>
                    <SelectValue placeholder={t('settings.selectPage')} />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="">{t('settings.latestPosts')}</SelectItem>
                    <SelectItem value="page-1">{t('settings.examplePage')}</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label htmlFor="posts_per_page_feed">{t('settings.feedPosts')}</Label>
                <Input type="number" min={1} max={50} value={10} onChange={e => handleChange('posts_per_page_feed', parseInt(e.target.value))} />
              </div>
              <div className="flex items-center gap-2">
                <Switch id="full_feed" checked={true} onCheckedChange={v => handleChange('full_feed', v)} />
                <Label htmlFor="full_feed">{t('settings.feedFullContent')}</Label>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Writing */}
        <TabsContent value="writing" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Edit className="h-4 w-4" />
                {t('settings.writing')}
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <Label htmlFor="default_editor">{t('settings.defaultEditor')}</Label>
                <Select value="tipTap" onValueChange={v => handleChange('default_editor', v)}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="tipTap">{t('settings.editorTipTap')}</SelectItem>
                    <SelectItem value="markdown">{t('settings.editorMarkdown')}</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="flex items-center gap-2">
                <Switch id="auto_save" checked={true} onCheckedChange={v => handleChange('auto_save', v)} />
                <Label htmlFor="auto_save">{t('settings.autosave')}</Label>
              </div>
              <div className="flex items-center gap-2">
                <Switch id="revisions" checked={true} onCheckedChange={v => handleChange('revisions', v)} />
                <Label htmlFor="revisions">{t('settings.enableRevisions')}</Label>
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
                {t('settings.media')}
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <Label htmlFor="max_file_size">{t('settings.maxFileSize')}</Label>
                <Input type="number" min={1} max={500} value={settings.max_file_size ?? 50} onChange={e => handleChange('max_file_size', parseInt(e.target.value))} />
              </div>
              <div className="flex items-center gap-2">
                <Switch id="image_optimization" checked={settings.image_optimization ?? true} onCheckedChange={v => handleChange('image_optimization', v)} />
                <Label htmlFor="image_optimization">{t('settings.optimizeImages')}</Label>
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
                {t('settings.i18n')}
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-4 md:grid-cols-3">
                <div>
                  <Label htmlFor="default_locale">{t('settings.defaultLocale')}</Label>
                  <Select value={settings.default_locale || 'pt-BR'} onValueChange={v => handleChange('default_locale', v)}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="pt-BR">{t('settings.localePtBR')}</SelectItem>
                      <SelectItem value="en">{t('settings.localeEn')}</SelectItem>
                      <SelectItem value="es-ES">{t('settings.spanish')}</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label>{t('settings.activeLocales')}</Label>
                  <div className="mt-2 grid max-h-40 gap-2 overflow-y-auto rounded-md border p-3 md:grid-cols-2">
                    {['pt-BR', 'en', 'es-ES', 'fr-FR', 'de-DE', 'it-IT', 'pt-PT', 'ru-RU', 'zh-CN', 'ja-JP', 'ko-KR', 'ar-SA', 'he-IL', 'fa-IR'].map((code) => {
                      const active = Array.isArray(settings.active_locales) ? settings.active_locales : ['pt-BR', 'en'];
                      return (
                        <label key={code} className="flex items-center gap-2 text-sm">
                          <Checkbox
                            checked={active.includes(code)}
                            onCheckedChange={(checked) => {
                              const next = checked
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
                  <Switch id="locale_in_url" checked={settings.locale_in_url ?? true} onCheckedChange={v => handleChange('locale_in_url', v)} />
                  <Label htmlFor="locale_in_url">{t('settings.localeInUrl')}</Label>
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
                {t('settings.seo')}
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center gap-2">
                <Switch id="seo_enabled" checked={settings.seo?.enabled ?? true} onCheckedChange={v => handleChange('seo.enabled', v)} />
                <Label htmlFor="seo_enabled">{t('settings.enableAutoSeo')}</Label>
              </div>
              <div className="flex items-center gap-2">
                <Switch id="locale_in_url_seo" checked={settings.seo?.includeLocaleInUrl ?? true} onCheckedChange={v => handleChange('seo.includeLocaleInUrl', v)} />
                <Label htmlFor="locale_in_url_seo">{t('settings.localeInSitemapUrls')}</Label>
              </div>
              <div className="grid gap-4 md:grid-cols-2">
                <div>
                  <Label htmlFor="default_changefreq">{t('settings.changefreqDefault')}</Label>
                  <Select value="weekly" onValueChange={v => handleChange('seo.defaultChangefreq', v)}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="always">{t('settings.changefreqAlways')}</SelectItem>
                      <SelectItem value="daily">{t('settings.changefreqDaily')}</SelectItem>
                      <SelectItem value="weekly">{t('settings.changefreqWeekly')}</SelectItem>
                      <SelectItem value="monthly">{t('settings.changefreqMonthly')}</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label htmlFor="default_priority">{t('settings.priorityDefault')}</Label>
                  <Input type="number" step="0.1" min={0} max={1} value={0.5} onChange={e => handleChange('seo.defaultPriority', parseFloat(e.target.value))} />
                </div>
              </div>
              <div>
                <Label htmlFor="ping_search_engines">{t('settings.pingSearchEngines')}</Label>
                <Switch id="ping_search_engines" checked={settings.seo?.pingSearchEngines ?? true} onCheckedChange={v => handleChange('seo.pingSearchEngines', v)} />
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
                {t('settings.advancedSecurity')}
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center gap-2">
                <Switch id="two_factor" checked={settings.two_factor ?? false} onCheckedChange={v => handleChange('two_factor', v)} />
                <Label htmlFor="two_factor">{t('settings.twoFactorAuth')}</Label>
              </div>
              <div className="flex items-center gap-2">
                <Switch id="login_notifications" checked={true} onCheckedChange={v => handleChange('login_notifications', v)} />
                <Label htmlFor="login_notifications">{t('settings.loginNotifications')}</Label>
              </div>
              <div>
                <Label htmlFor="session_timeout">{t('settings.sessionTimeout')}</Label>
                <Input type="number" min={5} max={1440} value={60} onChange={e => handleChange('session_timeout', parseInt(e.target.value))} />
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}