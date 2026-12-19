import { useState } from 'react';
import { Save, Trash2, Edit, FileStack } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { slugify } from '@/lib/utils';
import { useToast } from '@/hooks/useToast';
import { useConfirm } from '@/hooks/useConfirm';
import { useTranslation } from '@/hooks/useTranslation';
import {
  useContentTypes,
  CONTENT_TYPES_QUERY_KEY,
  pluralLabelOf,
  type ContentType,
} from '@/hooks/useContentTypes';

interface FormState {
  name: string;
  slug: string;
  pluralLabel: string;
  singularLabel: string;
  hasArchive: boolean;
  singleton: boolean;
}

const emptyForm: FormState = {
  name: '',
  slug: '',
  pluralLabel: '',
  singularLabel: '',
  hasArchive: false,
  singleton: false,
};

export function ContentTypesPage() {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const { confirm } = useConfirm();

  const { data: types = [], isLoading } = useContentTypes();
  const [form, setForm] = useState<FormState>(emptyForm);
  const [editingId, setEditingId] = useState<string | null>(null);

  const saveMutation = useMutation({
    mutationFn: async (values: FormState) => {
      const payload = {
        name: values.name,
        slug: values.slug,
        pluralLabel: values.pluralLabel || undefined,
        singularLabel: values.singularLabel || undefined,
        hasArchive: values.hasArchive,
        singleton: values.singleton,
      };
      if (editingId) {
        const type = types.find(t => t.id === editingId);
        return api.put(`/api/v1/content/types/${type?.id}`, payload);
      }
      return api.post('/api/v1/content/types', payload);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: CONTENT_TYPES_QUERY_KEY });
      toast.success(editingId ? t('cms.content.typeUpdated') : t('cms.content.typeCreated'));
      setForm(emptyForm);
      setEditingId(null);
    },
    onError: () => toast.error(t('cms.content.saveError')),
  });

  const deleteMutation = useMutation({
    mutationFn: (typeId: string) => api.delete(`/api/v1/content/types/${typeId}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: CONTENT_TYPES_QUERY_KEY });
      toast.success(t('cms.content.typeDeleted'));
    },
    onError: () => toast.error(t('cms.content.deleteError')),
  });

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    saveMutation.mutate(form);
  };

  const startEdit = (type: ContentType) => {
    setEditingId(type.id);
    setForm({
      name: type.name,
      slug: type.slug,
      pluralLabel: type.pluralLabel ?? '',
      singularLabel: type.singularLabel ?? '',
      hasArchive: type.hasArchive,
      singleton: type.singleton,
    });
  };

  const resetForm = () => {
    setForm(emptyForm);
    setEditingId(null);
  };

  const deleteType = (type: ContentType) => {
    confirm({
      title: t('cms.content.deleteTypeTitle'),
      description: t('content.deleteTypeConfirm', { name: type.name }),
      variant: 'destructive',
      onConfirm: () => deleteMutation.mutate(type.id),
    });
  };

  if (isLoading) {
    return (
      <div className="container mx-auto px-4 py-6">
        <div className="animate-pulse space-y-6">
          <div className="grid gap-4 lg:grid-cols-4">
            <Card><CardContent className="h-8 w-1/3" /></Card>
            <Card><CardContent className="h-8 w-1/3" /></Card>
            <Card><CardContent className="h-8 w-1/3" /></Card>
            <Card><CardContent className="h-8 w-1/3" /></Card>
          </div>
          <Card><CardContent className="h-96 w-full" /></Card>
        </div>
      </div>
    );
  }

  return (
    <div className="container mx-auto px-4 py-6 space-y-6">
      <div className="flex items-center gap-3">
        <FileStack className="h-6 w-6 text-primary" />
        <div>
          <h1 className="text-2xl font-bold">{t('cms.content.typesTitle')}</h1>
          <p className="text-muted-foreground">{t('cms.content.typesDescription')}</p>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-[320px_1fr]">
        {/* Form Column */}
        <Card className="lg:sticky lg:top-6 h-fit">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <FileStack className="h-5 w-5" />
              {editingId ? t('content.editTypeTitle', { name: pluralLabelOf(types.find(t => t.id === editingId)!) }) : t('cms.content.newType')}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="ct-name">{t('cms.common.name')}</Label>
                <Input
                  id="ct-name"
                  value={form.name}
                  onChange={(event) => {
                    const name = event.target.value;
                    setForm((prev) => ({
                      ...prev,
                      name,
                      slug: prev.slug || slugify(name),
                    }));
                  }}
                  required
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="ct-slug">{t('cms.common.slug')}</Label>
                <Input
                  id="ct-slug"
                  value={form.slug}
                  onChange={(event) => setForm({ ...form, slug: event.target.value })}
                  required
                  pattern="^[a-z0-9-]+$"
                  title={t('cms.content.slugPattern')}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="ct-singular">{t('cms.content.singularLabel')}</Label>
                <Input
                  id="ct-singular"
                  value={form.singularLabel}
                  onChange={(event) => setForm({ ...form, singularLabel: event.target.value })}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="ct-plural">{t('cms.content.pluralLabel')}</Label>
                <Input
                  id="ct-plural"
                  value={form.pluralLabel}
                  onChange={(event) => setForm({ ...form, pluralLabel: event.target.value })}
                />
              </div>

              <div className="flex items-center gap-6">
                <label className="flex items-center gap-2 text-sm">
                  <Switch
                    checked={form.hasArchive}
                    onCheckedChange={(checked) => setForm({ ...form, hasArchive: checked })}
                  />
                  {t('cms.content.hasArchive')}
                </label>
                <label className="flex items-center gap-2 text-sm">
                  <Switch
                    checked={form.singleton}
                    onCheckedChange={(checked) => setForm({ ...form, singleton: checked })}
                  />
                  {t('cms.content.isSingleton')}
                </label>
              </div>

              <div className="flex items-center gap-2 pt-2 border-t">
                <Button type="submit" disabled={saveMutation.isPending} className="flex-1">
                  <Save className="h-4 w-4 mr-2" />
                  {saveMutation.isPending ? t('cms.common.saving') : t('cms.common.save')}
                </Button>
                {editingId && (
                  <Button type="button" variant="outline" onClick={resetForm} className="flex-1">
                    {t('cms.common.cancel')}
                  </Button>
                )}
              </div>
            </form>
          </CardContent>
        </Card>

        {/* Table Column */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <FileStack className="h-5 w-5" />
              {t('content.existingTypes', { count: types.length })}
            </CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            {types.length === 0 ? (
              <div className="p-8 text-center">
                <p className="text-muted-foreground">{t('cms.content.noTypes')}</p>
              </div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>{t('cms.common.name')}</TableHead>
                    <TableHead>{t('cms.common.slug')}</TableHead>
                    <TableHead className="hidden md:table-cell">{t('cms.content.singularLabel')}</TableHead>
                    <TableHead className="hidden lg:table-cell">{t('cms.content.pluralLabel')}</TableHead>
                    <TableHead className="text-center w-[120px]">{t('cms.common.actions')}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {types.map((type) => (
                    <TableRow key={type.id} className={editingId === type.id ? 'bg-accent/50' : ''}>
                      <TableCell className="font-medium">{type.name}</TableCell>
                      <TableCell><code>{type.slug}</code></TableCell>
                      <TableCell className="hidden md:table-cell">{type.singularLabel || '—'}</TableCell>
                      <TableCell className="hidden lg:table-cell">{type.pluralLabel || '—'}</TableCell>
                      <TableCell>
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="ghost" className="h-8 w-8 p-0">
                              <span className="sr-only">{t('cms.common.actions')}</span>
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuItem onClick={() => startEdit(type)}>
                              <Edit className="h-4 w-4 mr-2" />
                              {t('cms.common.edit')}
                            </DropdownMenuItem>
                            <DropdownMenuItem
                              onClick={() => deleteType(type)}
                              className="text-destructive"
                            >
                              <Trash2 className="h-4 w-4 mr-2" />
                              {t('cms.common.delete')}
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}