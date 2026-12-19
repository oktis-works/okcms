import { useMemo, useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { RefreshCw, Plus, Download, Upload, Check, X } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Checkbox } from '@/components/ui/checkbox';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { api } from '@/lib/api';
import { useToast } from '@/hooks/useToast';
import { useTranslation } from '@/hooks/useTranslation';
import { LOCALES } from '@/components/providers/LocaleProvider';

interface LocaleString {
  id: string;
  namespace: string;
  key: string;
  locale: string;
  value: string;
  description: string | null;
  context: string | null;
  pluralRule: string | null;
  isObsolete: boolean;
  updatedAt: string;
}

interface LocaleConflict {
  id: string;
  namespace: string;
  key: string;
  locale: string;
  cmsValue: string | null;
  incomingValue: string;
  source: string;
  status: string;
  createdAt: string;
}

interface NamespaceInfo {
  namespace: string;
  strings: number;
  locales: string[];
  updatedAt: string | null;
}

interface StringsResponse {
  data: LocaleString[];
  pagination: { page: number; limit: number; total: number; totalPages: number };
}

export function TranslationsPage() {
  const { t } = useTranslation();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const [tab, setTab] = useState('strings');
  const [namespaceFilter, setNamespaceFilter] = useState('');
  const [localeFilter, setLocaleFilter] = useState('en');
  const [search, setSearch] = useState('');
  const [includeObsolete, setIncludeObsolete] = useState(false);
  const [page, setPage] = useState(1);

  const [editing, setEditing] = useState<LocaleString | null>(null);
  const [editValue, setEditValue] = useState('');
  const [editDescription, setEditDescription] = useState('');
  const [showNew, setShowNew] = useState(false);
  const [newString, setNewString] = useState({ namespace: 'cms', locale: 'en', key: '', value: '', description: '' });

  const [importFormat, setImportFormat] = useState<'json' | 'xliff'>('json');
  const [importNamespace, setImportNamespace] = useState('cms');
  const [importLocale, setImportLocale] = useState('en');
  const [importContent, setImportContent] = useState('');
  const [exportFormat, setExportFormat] = useState<'json' | 'xliff'>('json');

  const [fallbackDraft, setFallbackDraft] = useState<Record<string, string>>({});

  const { data: namespaces = [] } = useQuery<NamespaceInfo[]>({
    queryKey: ['i18n-namespaces'],
    queryFn: async () => {
      const response = await api.get('/api/v1/i18n/namespaces');
      return (response.data.data ?? []) as NamespaceInfo[];
    },
  });

  const { data: stringsData, isLoading: stringsLoading } = useQuery<StringsResponse>({
    queryKey: ['i18n-strings', namespaceFilter, localeFilter, search, includeObsolete, page],
    queryFn: async () => {
      const params = new URLSearchParams({ page: String(page), limit: '50' });
      if (namespaceFilter) params.set('namespace', namespaceFilter);
      if (localeFilter) params.set('locale', localeFilter);
      if (search) params.set('search', search);
      if (includeObsolete) params.set('includeObsolete', 'true');
      const response = await api.get(`/api/v1/i18n/strings?${params.toString()}`);
      return response.data as StringsResponse;
    },
  });

  const { data: conflicts = [] } = useQuery<LocaleConflict[]>({
    queryKey: ['i18n-conflicts', localeFilter],
    queryFn: async () => {
      const params = new URLSearchParams({ status: 'pending' });
      if (localeFilter) params.set('locale', localeFilter);
      const response = await api.get(`/api/v1/i18n/conflicts?${params.toString()}`);
      return (response.data.data ?? []) as LocaleConflict[];
    },
  });

  const { data: fallbacks = {} } = useQuery<Record<string, string[]>>({
    queryKey: ['i18n-fallbacks'],
    queryFn: async () => {
      const response = await api.get('/api/v1/i18n/fallbacks');
      return (response.data.data ?? {}) as Record<string, string[]>;
    },
  });

  const fallbackLocales = useMemo(() => {
    const keys = new Set<string>([...Object.keys(fallbacks), ...LOCALES.map((locale) => locale.code)]);
    return [...keys].sort();
  }, [fallbacks]);

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ['i18n-strings'] });
    queryClient.invalidateQueries({ queryKey: ['i18n-namespaces'] });
    queryClient.invalidateQueries({ queryKey: ['i18n-conflicts'] });
    queryClient.invalidateQueries({ queryKey: ['i18n-fallbacks'] });
  };

  const updateMutation = useMutation({
    mutationFn: (payload: { id: string; value: string; description?: string | null }) =>
      api.put(`/api/v1/i18n/strings/${payload.id}`, {
        value: payload.value,
        description: payload.description ?? null,
      }),
    onSuccess: () => {
      invalidate();
      toast.success(t('cms.translations.updated'));
      setEditing(null);
    },
    onError: (error: any) => {
      toast.error(error?.response?.data?.error ?? t('cms.translations.failedToUpdate'));
    },
  });

  const createMutation = useMutation({
    mutationFn: (payload: { namespace: string; locale: string; key: string; value: string; description?: string }) =>
      api.post('/api/v1/i18n/strings', {
        ...payload,
        description: payload.description || null,
      }),
    onSuccess: () => {
      invalidate();
      toast.success(t('cms.translations.created'));
      setShowNew(false);
      setNewString({ namespace: 'cms', locale: 'en', key: '', value: '', description: '' });
    },
    onError: (error: any) => {
      toast.error(error?.response?.data?.error ?? t('cms.translations.failedToCreate'));
    },
  });

  const importMutation = useMutation({
    mutationFn: () =>
      api.post('/api/v1/i18n/import', {
        format: importFormat,
        namespace: importNamespace,
        locale: importLocale,
        content: importContent,
      }),
    onSuccess: (response) => {
      invalidate();
      toast.success(`${t('cms.common.import')}: ${response.data?.upserted ?? 0}`);
      setImportContent('');
    },
    onError: (error: any) => {
      toast.error(error?.response?.data?.error ?? t('cms.common.error'));
    },
  });

  const resolveMutation = useMutation({
    mutationFn: (payload: { id: string; resolution: 'local' | 'incoming' }) =>
      api.post(`/api/v1/i18n/conflicts/${payload.id}/resolve`, { resolution: payload.resolution }),
    onSuccess: () => {
      invalidate();
      toast.success(t('cms.common.success'));
    },
    onError: () => toast.error(t('cms.common.error')),
  });

  const fallbackMutation = useMutation({
    mutationFn: (payload: { locale: string; chain: string[] }) =>
      api.put(`/api/v1/i18n/fallbacks/${encodeURIComponent(payload.locale)}`, { fallbacks: payload.chain }),
    onSuccess: () => {
      invalidate();
      toast.success(t('cms.common.saved'));
    },
    onError: () => toast.error(t('cms.common.error')),
  });

  const cleanupMutation = useMutation({
    mutationFn: (namespace: string) => api.post('/api/v1/i18n/cleanup', { namespace }),
    onSuccess: () => {
      invalidate();
      toast.success(t('cms.common.success'));
    },
    onError: () => toast.error(t('cms.common.error')),
  });

  const handleExport = async () => {
    try {
      const response = await api.get('/api/v1/i18n/export', {
        params: {
          locale: localeFilter,
          namespace: namespaceFilter || undefined,
          format: exportFormat,
        },
        responseType: exportFormat === 'xliff' ? 'text' : 'json',
      });
      const content = exportFormat === 'xliff'
        ? String(response.data)
        : JSON.stringify(response.data, null, 2);
      const blob = new Blob([content], {
        type: exportFormat === 'xliff' ? 'application/xliff+xml' : 'application/json',
      });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `okcms-${localeFilter}.${exportFormat === 'xliff' ? 'xliff' : 'json'}`;
      link.click();
      URL.revokeObjectURL(url);
    } catch (error: any) {
      toast.error(error?.response?.data?.error ?? t('cms.common.error'));
    }
  };

  const openEdit = (row: LocaleString) => {
    setEditing(row);
    setEditValue(row.value);
    setEditDescription(row.description ?? '');
  };

  const totalPages = stringsData?.pagination.totalPages ?? 1;

  return (
    <div className="container mx-auto px-4 py-6 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-3xl font-bold">{t('cms.nav.translations')}</h1>
          <p className="text-muted-foreground">
            {namespaces.length} {t('cms.i18n.namespaces')}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" onClick={() => invalidate()}>
            <RefreshCw className="mr-2 h-4 w-4" />
            {t('cms.common.refresh')}
          </Button>
          <Button onClick={() => setShowNew(true)}>
            <Plus className="mr-2 h-4 w-4" />
            {t('cms.translations.addNew')}
          </Button>
        </div>
      </div>

      <div className="flex flex-wrap items-end gap-3">
        <div className="w-48">
          <Label>{t('cms.i18n.locale')}</Label>
          <select
            className="h-10 w-full rounded-md border bg-background px-3 text-sm"
            value={localeFilter}
            onChange={(e) => { setLocaleFilter(e.target.value); setPage(1); }}
          >
            {LOCALES.map((locale) => (
              <option key={locale.code} value={locale.code}>{locale.nativeName}</option>
            ))}
          </select>
        </div>
        <div className="w-56">
          <Label>{t('cms.i18n.namespace')}</Label>
          <select
            className="h-10 w-full rounded-md border bg-background px-3 text-sm"
            value={namespaceFilter}
            onChange={(e) => { setNamespaceFilter(e.target.value); setPage(1); }}
          >
            <option value="">{t('cms.common.all')} ({namespaces.length})</option>
            {namespaces.map((item) => (
              <option key={item.namespace} value={item.namespace}>
                {item.namespace} ({item.strings})
              </option>
            ))}
          </select>
        </div>
        <div className="flex-1 min-w-[200px]">
          <Label>{t('cms.common.search')}</Label>
          <Input
            value={search}
            onChange={(e) => { setSearch(e.target.value); setPage(1); }}
            placeholder={t('cms.i18n.search')}
          />
        </div>
        <label className="flex items-center gap-2 pb-2 text-sm">
          <Checkbox
            checked={includeObsolete}
            onCheckedChange={(checked) => { setIncludeObsolete(Boolean(checked)); setPage(1); }}
          />
          {t('cms.translations.translated')} / obsolete
        </label>
      </div>

      <Tabs value={tab} onValueChange={setTab}>
        <TabsList>
          <TabsTrigger value="strings">{t('cms.i18n.strings')}</TabsTrigger>
          <TabsTrigger value="conflicts">{t('cms.i18n.conflicts')} ({conflicts.length})</TabsTrigger>
          <TabsTrigger value="fallbacks">{t('cms.i18n.fallbacks')}</TabsTrigger>
          <TabsTrigger value="transfer">{t('cms.common.import')} / {t('cms.common.export')}</TabsTrigger>
        </TabsList>

        <TabsContent value="strings">
          <Card>
            <CardContent className="pt-4">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>{t('cms.i18n.key')}</TableHead>
                    <TableHead>{t('cms.i18n.value')}</TableHead>
                    <TableHead>{t('cms.i18n.namespace')}</TableHead>
                    <TableHead>{t('cms.i18n.locale')}</TableHead>
                    <TableHead className="text-right">{t('cms.common.actions')}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {stringsLoading ? (
                    <TableRow><TableCell colSpan={5}>{t('cms.common.loading')}</TableCell></TableRow>
                  ) : (stringsData?.data ?? []).length === 0 ? (
                    <TableRow><TableCell colSpan={5}>{t('cms.common.noResults')}</TableCell></TableRow>
                  ) : (stringsData?.data ?? []).map((row) => (
                    <TableRow key={row.id}>
                      <TableCell className="font-mono text-xs">{row.key}</TableCell>
                      <TableCell className="max-w-md break-words">{row.value}</TableCell>
                      <TableCell>{row.namespace}</TableCell>
                      <TableCell>{row.locale}</TableCell>
                      <TableCell className="text-right">
                        <Button size="sm" variant="outline" onClick={() => openEdit(row)}>
                          {t('cms.common.edit')}
                        </Button>
                        {row.isObsolete && <Badge className="ml-2" variant="secondary">obsolete</Badge>}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
              <div className="mt-4 flex items-center justify-between text-sm">
                <span>
                  {t('cms.i18n.page')} {page} / {Math.max(1, totalPages)} ({stringsData?.pagination.total ?? 0})
                </span>
                <div className="flex gap-2">
                  <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
                    {t('cms.common.previous')}
                  </Button>
                  <Button variant="outline" size="sm" disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)}>
                    {t('cms.common.next')}
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="conflicts">
          <Card>
            <CardContent className="pt-4 space-y-4">
              {conflicts.length === 0 ? (
                <p className="text-sm text-muted-foreground">{t('cms.common.noResults')}</p>
              ) : conflicts.map((conflict) => (
                <div key={conflict.id} className="rounded-lg border p-4 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="font-mono text-xs">
                      {conflict.namespace} · {conflict.key} · {conflict.locale} · {conflict.source}
                    </div>
                    <div className="flex gap-2">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => resolveMutation.mutate({ id: conflict.id, resolution: 'local' })}
                      >
                        <Check className="mr-1 h-4 w-4" />
                        {t('cms.i18n.resolveLocal')}
                      </Button>
                      <Button
                        size="sm"
                        onClick={() => resolveMutation.mutate({ id: conflict.id, resolution: 'incoming' })}
                      >
                        <X className="mr-1 h-4 w-4" />
                        {t('cms.i18n.resolveIncoming')}
                      </Button>
                    </div>
                  </div>
                  <div className="grid gap-2 md:grid-cols-2">
                    <div>
                      <div className="text-xs text-muted-foreground">{t('cms.i18n.cmsValue')}</div>
                      <div className="rounded bg-muted p-2 text-sm break-words">{conflict.cmsValue ?? '—'}</div>
                    </div>
                    <div>
                      <div className="text-xs text-muted-foreground">{t('cms.i18n.incomingValue')}</div>
                      <div className="rounded bg-muted p-2 text-sm break-words">{conflict.incomingValue}</div>
                    </div>
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="fallbacks">
          <Card>
            <CardHeader>
              <CardTitle>{t('cms.i18n.fallbacks')}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {fallbackLocales.map((locale) => {
                const chain = fallbackDraft[locale] ?? (fallbacks[locale] ?? [locale]).join(', ');
                return (
                  <div key={locale} className="flex flex-wrap items-center gap-3">
                    <div className="w-28 font-mono text-sm">{locale}</div>
                    <Input
                      className="flex-1 min-w-[220px]"
                      value={chain}
                      onChange={(e) => setFallbackDraft((prev) => ({ ...prev, [locale]: e.target.value }))}
                    />
                    <Button
                      size="sm"
                      onClick={() => fallbackMutation.mutate({
                        locale,
                        chain: chain.split(',').map((item) => item.trim()).filter(Boolean),
                      })}
                    >
                      {t('cms.common.save')}
                    </Button>
                  </div>
                );
              })}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="transfer">
          <div className="grid gap-6 md:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle>{t('cms.common.import')}</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="flex gap-3">
                  <div className="flex-1">
                    <Label>{t('cms.i18n.namespace')}</Label>
                    <Input value={importNamespace} onChange={(e) => setImportNamespace(e.target.value)} />
                  </div>
                  <div className="flex-1">
                    <Label>{t('cms.i18n.locale')}</Label>
                    <Input value={importLocale} onChange={(e) => setImportLocale(e.target.value)} />
                  </div>
                </div>
                <div>
                  <Label>{t('cms.common.format')}</Label>
                  <select
                    className="h-10 w-full rounded-md border bg-background px-3 text-sm"
                    value={importFormat}
                    onChange={(e) => setImportFormat(e.target.value as 'json' | 'xliff')}
                  >
                    <option value="json">JSON</option>
                    <option value="xliff">XLIFF</option>
                  </select>
                </div>
                <Textarea
                  rows={8}
                  value={importContent}
                  onChange={(e) => setImportContent(e.target.value)}
                  placeholder="JSON / XLIFF content"
                />
                <Button
                  disabled={!importContent.trim() || importMutation.isPending}
                  onClick={() => importMutation.mutate()}
                >
                  <Upload className="mr-2 h-4 w-4" />
                  {t('cms.common.import')}
                </Button>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>{t('cms.common.export')}</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <div>
                  <Label>{t('cms.common.format')}</Label>
                  <select
                    className="h-10 w-full rounded-md border bg-background px-3 text-sm"
                    value={exportFormat}
                    onChange={(e) => setExportFormat(e.target.value as 'json' | 'xliff')}
                  >
                    <option value="json">JSON</option>
                    <option value="xliff">XLIFF</option>
                  </select>
                </div>
                <p className="text-sm text-muted-foreground">
                  {t('cms.i18n.locale')}: {localeFilter} · {t('cms.i18n.namespace')}: {namespaceFilter || t('cms.common.all')}
                </p>
                <Button variant="outline" onClick={() => void handleExport()}>
                  <Download className="mr-2 h-4 w-4" />
                  {t('cms.common.export')}
                </Button>
              </CardContent>
            </Card>
          </div>

          <Card className="mt-6">
            <CardHeader>
              <CardTitle>{t('cms.i18n.namespaces')}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              {namespaces.map((item) => (
                <div key={item.namespace} className="flex flex-wrap items-center justify-between gap-2 rounded border p-3">
                  <div>
                    <div className="font-mono text-sm">{item.namespace}</div>
                    <div className="text-xs text-muted-foreground">
                      {item.strings} strings · {item.locales.join(', ')}
                    </div>
                  </div>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => cleanupMutation.mutate(item.namespace)}
                  >
                    {t('cms.i18n.cleanup')}
                  </Button>
                </div>
              ))}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      <Dialog open={Boolean(editing)} onOpenChange={(open) => { if (!open) setEditing(null); }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t('cms.translations.edit')}</DialogTitle>
            <DialogDescription className="font-mono text-xs">
              {editing?.namespace} · {editing?.key} · {editing?.locale}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div>
              <Label>{t('cms.i18n.value')}</Label>
              <Textarea rows={4} value={editValue} onChange={(e) => setEditValue(e.target.value)} />
            </div>
            <div>
              <Label>{t('cms.common.description')}</Label>
              <Textarea rows={2} value={editDescription} onChange={(e) => setEditDescription(e.target.value)} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditing(null)}>{t('cms.common.cancel')}</Button>
            <Button
              disabled={!editing || updateMutation.isPending}
              onClick={() => editing && updateMutation.mutate({
                id: editing.id,
                value: editValue,
                description: editDescription || null,
              })}
            >
              {t('cms.common.save')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={showNew} onOpenChange={setShowNew}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t('cms.translations.addNew')}</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>{t('cms.i18n.namespace')}</Label>
                <Input value={newString.namespace} onChange={(e) => setNewString((s) => ({ ...s, namespace: e.target.value }))} />
              </div>
              <div>
                <Label>{t('cms.i18n.locale')}</Label>
                <Input value={newString.locale} onChange={(e) => setNewString((s) => ({ ...s, locale: e.target.value }))} />
              </div>
            </div>
            <div>
              <Label>{t('cms.i18n.key')}</Label>
              <Input value={newString.key} onChange={(e) => setNewString((s) => ({ ...s, key: e.target.value }))} />
            </div>
            <div>
              <Label>{t('cms.i18n.value')}</Label>
              <Textarea rows={3} value={newString.value} onChange={(e) => setNewString((s) => ({ ...s, value: e.target.value }))} />
            </div>
            <div>
              <Label>{t('cms.common.description')}</Label>
              <Input value={newString.description} onChange={(e) => setNewString((s) => ({ ...s, description: e.target.value }))} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowNew(false)}>{t('cms.common.cancel')}</Button>
            <Button
              disabled={!newString.key || !newString.value || createMutation.isPending}
              onClick={() => createMutation.mutate(newString)}
            >
              {t('cms.translations.create')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
