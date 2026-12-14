import { useState } from 'react';
import { Plus, Pencil, Trash2, FileStack } from 'lucide-react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { api } from '@/lib/api';
import { useToast } from '@/hooks/useToast';
import { useConfirm } from '@/hooks/useConfirm';
import { useTranslation } from '@/hooks/useTranslation';
interface ContentType {
  id: string;
  name: string;
  slug: string;
  pluralLabel: string | null;
  singularLabel: string | null;
  hasArchive: boolean;
  singleton: boolean;
  supports: Record<string, unknown>;
  defaultFields: Record<string, unknown>;
  meta: Record<string, unknown>;
  createdAt: string;
  updatedAt: string;
}

interface FormState {
  name: string;
  slug: string;
  pluralLabel: string;
  singularLabel: string;
  hasArchive: boolean;
  singleton: boolean;
  supports: Record<string, unknown>;
  defaultFields: Record<string, unknown>;
  meta: Record<string, unknown>;
}

const emptyForm: FormState = {
  name: '',
  slug: '',
  pluralLabel: '',
  singularLabel: '',
  hasArchive: false,
  singleton: false,
  supports: {},
  defaultFields: {},
  meta: {},
};

export function ContentTypesPage() {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const { confirm } = useConfirm();
  const [editing, setEditing] = useState<ContentType | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState<FormState>(emptyForm);

  const { data: types = [], isLoading } = useQuery<ContentType[]>({
    queryKey: ['content-types'],
    queryFn: async () => {
      const response = await api.get('/api/v1/content/types/list');
      return response.data.data;
    },
  });

  const saveMutation = useMutation({
    mutationFn: async (values: FormState) => {
      const payload = {
        ...values,
        pluralLabel: values.pluralLabel || undefined,
        singularLabel: values.singularLabel || undefined,
      };
      if (editing) {
        return api.put(`/api/v1/content/types/${editing.id}`, payload);
      }
      return api.post('/api/v1/content/types', payload);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['content-types'] });
      toast.success(editing ? t('content.typeUpdated') : t('content.typeCreated'));
      closeForm();
    },
    onError: () => toast.error(t('content.saveError')),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => api.delete(`/api/v1/content/types/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['content-types'] });
      toast.success(t('content.typeDeleted'));
    },
    onError: () => toast.error(t('content.deleteError')),
  });

  function closeForm() {
    setShowForm(false);
    setEditing(null);
    setForm(emptyForm);
  }

  function openCreate() {
    setEditing(null);
    setForm(emptyForm);
    setShowForm(true);
  }

  function openEdit(type: ContentType) {
    setEditing(type);
    setForm({
      name: type.name,
      slug: type.slug,
      pluralLabel: type.pluralLabel ?? '',
      singularLabel: type.singularLabel ?? '',
      hasArchive: type.hasArchive,
      singleton: type.singleton,
      supports: type.supports ?? {},
      defaultFields: type.defaultFields ?? {},
      meta: type.meta ?? {},
    });
    setShowForm(true);
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <FileStack className="h-6 w-6 text-primary" />
          <div>
            <h1 className="text-2xl font-bold">{t('nav.content.types')}</h1>
            <p className="text-muted-foreground">{t('content.typesDescription')}</p>
          </div>
        </div>
        <Button onClick={openCreate}>
          <Plus className="h-4 w-4 mr-2" />
          {t('nav.content.create')}
        </Button>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>{types.length} {t('common.type')}(s)</CardTitle>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <p className="text-sm text-muted-foreground">{t('common.loading')}</p>
          ) : types.length === 0 ? (
            <p className="text-sm text-muted-foreground">{t('content.noTypesCreated')}</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t('common.name')}</TableHead>
                  <TableHead>{t('common.slug')}</TableHead>
                  <TableHead>{t('content.hasArchive')}</TableHead>
                  <TableHead>{t('content.isSingleton')}</TableHead>
                  <TableHead className="text-right">{t('common.actions')}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {types.map((type) => (
                  <TableRow key={type.id}>
                    <TableCell className="font-medium">
                      {type.name}
                      {type.pluralLabel && (
                        <span className="block text-xs text-muted-foreground">{type.pluralLabel}</span>
                      )}
                    </TableCell>
                    <TableCell><code className="text-xs">{type.slug}</code></TableCell>
                    <TableCell>
                      <Badge variant={type.hasArchive ? 'default' : 'secondary'}>
                        {type.hasArchive ? t('common.yes') : t('common.no')}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <Badge variant={type.singleton ? 'default' : 'secondary'}>
                        {type.singleton ? t('common.yes') : t('common.no')}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right space-x-2">
                      <Button variant="ghost" size="sm" onClick={() => openEdit(type)}>
                        <Pencil className="h-4 w-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        className="text-destructive"
                        onClick={() =>
                          confirm({
                            title: t('content.deleteTypeTitle'),
                            description: t('content.deleteTypeConfirm', { name: type.name }),
                            variant: 'destructive',
                            onConfirm: () => deleteMutation.mutate(type.id),
                          })
                        }
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <Dialog open={showForm} onOpenChange={(open) => { if (!open) closeForm(); }}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>{editing ? t('content.editType') : t('content.newType')}</DialogTitle>
          </DialogHeader>

          <form
              className="space-y-4"
              onSubmit={(event) => {
                event.preventDefault();
                saveMutation.mutate(form);
              }}
            >
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="ct-name">{t('common.name')}</Label>
                  <Input
                    id="ct-name"
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="ct-slug">{t('common.slug')}</Label>
                  <Input
                    id="ct-slug"
                    value={form.slug}
                    onChange={(e) => setForm({ ...form, slug: e.target.value })}
                    required
                    pattern="^[a-z0-9-]+$"
                    title={t('content.slugPattern')}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="ct-singular">{t('content.singularLabel')}</Label>
                  <Input
                    id="ct-singular"
                    value={form.singularLabel}
                    onChange={(e) => setForm({ ...form, singularLabel: e.target.value })}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="ct-plural">{t('content.pluralLabel')}</Label>
                  <Input
                    id="ct-plural"
                    value={form.pluralLabel}
                    onChange={(e) => setForm({ ...form, pluralLabel: e.target.value })}
                  />
                </div>
              </div>

              <div className="flex items-center gap-6">
                <label className="flex items-center gap-2 text-sm">
                  <Switch
                    checked={form.hasArchive}
                    onCheckedChange={(checked) => setForm({ ...form, hasArchive: checked })}
                  />
                  {t('content.hasArchive')}
                </label>
                <label className="flex items-center gap-2 text-sm">
                  <Switch
                    checked={form.singleton}
                    onCheckedChange={(checked) => setForm({ ...form, singleton: checked })}
                  />
                  {t('content.isSingleton')}
                </label>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <Button type="button" variant="outline" onClick={closeForm}>
                  {t('common.cancel')}
                </Button>
                <Button type="submit" disabled={saveMutation.isPending}>
                  {saveMutation.isPending ? t('common.saving') : t('common.save')}
                </Button>
              </div>
            </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
