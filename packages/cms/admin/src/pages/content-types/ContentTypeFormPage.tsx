import { useEffect, useState } from 'react';
import { useNavigate, useParams, Link } from 'react-router-dom';
import { ArrowLeft, FileStack, Plus, Save, Trash2 } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Checkbox } from '@/components/ui/checkbox';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { slugify } from '@/lib/utils';
import { useToast } from '@/hooks/useToast';
import { useConfirm } from '@/hooks/useConfirm';
import { useTranslation } from '@/hooks/useTranslation';
import {
  useContentTypes,
  useContentTypeById,
  CONTENT_TYPES_QUERY_KEY,
  pluralLabelOf,
  type ContentTypeTaxonomy,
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

interface TaxonomyItem extends ContentTypeTaxonomy {
  _count?: { terms: number };
}

/**
 * Create (`/content-types/new`) or edit (`/content-types/:id`) a content type.
 * The edit view also attaches or detaches the taxonomies of the type, which
 * are the links shown in that type's sidebar menu.
 */
export function ContentTypeFormPage() {
  const { t } = useTranslation();
  const { id } = useParams();
  const isEditing = Boolean(id);
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const { confirm } = useConfirm();

  const { data: typeById, isLoading: typeLoading } = useContentTypeById(id);
  const [form, setForm] = useState<FormState>(emptyForm);

  useEffect(() => {
    if (!typeById) return;
    setForm({
      name: typeById.name,
      slug: typeById.slug,
      pluralLabel: typeById.pluralLabel ?? '',
      singularLabel: typeById.singularLabel ?? '',
      hasArchive: typeById.hasArchive,
      singleton: typeById.singleton,
    });
  }, [typeById]);

  const { data: allTaxonomies = [] } = useQuery({
    queryKey: ['taxonomies-all'],
    queryFn: async () => {
      const response = await api.get('/api/v1/taxonomies?limit=100');
      return (response.data.data ?? []) as TaxonomyItem[];
    },
    enabled: isEditing,
  });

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
      if (typeById) return api.put(`/api/v1/content/types/${typeById.id}`, payload);
      return api.post('/api/v1/content/types', payload);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: CONTENT_TYPES_QUERY_KEY });
      toast.success(typeById ? t('cms.content.typeUpdated') : t('cms.content.typeCreated'));
      navigate(form.slug ? `/content/type/${form.slug}` : '/');
    },
    onError: () => toast.error(t('cms.content.saveError')),
  });

  const deleteMutation = useMutation({
    mutationFn: (typeId: string) => api.delete(`/api/v1/content/types/${typeId}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: CONTENT_TYPES_QUERY_KEY });
      toast.success(t('cms.content.typeDeleted'));
      navigate('/');
    },
    onError: () => toast.error(t('cms.content.deleteError')),
  });

  const attachMutation = useMutation({
    mutationFn: ({ taxonomyId, attach }: { taxonomyId: string; attach: boolean }) =>
      attach
        ? api.post(`/api/v1/taxonomies/${taxonomyId}/content-types`, { contentTypeId: typeById?.id })
        : api.delete(`/api/v1/taxonomies/${taxonomyId}/content-types/${typeById?.id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: CONTENT_TYPES_QUERY_KEY });
    },
    onError: () => toast.error(t('cms.common.error')),
  });

  const attachedIds = new Set((typeById?.taxonomies ?? []).map((taxonomy) => taxonomy.id));

  if (isEditing && typeLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-8 w-1/3" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  if (isEditing && !typeLoading && !typeById) {
    return (
      <div className="container mx-auto px-4 py-6">
        <Card>
          <CardContent className="p-8 text-center space-y-4">
            <p className="text-muted-foreground">{t('cms.content.typeNotFound')}</p>
            <Button asChild>
              <Link to="/content-types/new">{t('cms.nav.contentTypeNew')}</Link>
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <Link to="/" className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="h-4 w-4" />
        {t('cms.common.back')}
      </Link>

      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <FileStack className="h-6 w-6 text-primary" />
          <div>
            <h1 className="text-2xl font-bold">
              {typeById ? t('content.editTypeTitle', { name: pluralLabelOf(typeById) }) : t('cms.content.newType')}
            </h1>
            <p className="text-muted-foreground">{t('cms.content.typesDescription')}</p>
          </div>
        </div>
        {typeById && (
          <Button
            variant="outline"
            className="text-destructive"
            onClick={() =>
              confirm({
                title: t('cms.content.deleteTypeTitle'),
                description: t('content.deleteTypeConfirm', { name: typeById.name }),
                variant: 'destructive',
                onConfirm: () => deleteMutation.mutate(typeById.id),
              })
            }
          >
            <Trash2 className="h-4 w-4 mr-2" />
            {t('cms.common.delete')}
          </Button>
        )}
      </div>

      <form
        className="space-y-6"
        onSubmit={(event) => {
          event.preventDefault();
          saveMutation.mutate(form);
        }}
      >
        <div className="flex justify-end">
          <Button type="submit" disabled={saveMutation.isPending}>
            <Save className="h-4 w-4 mr-2" />
            {saveMutation.isPending ? t('cms.common.saving') : t('cms.common.save')}
          </Button>
        </div>

        <Card>
          <CardHeader>
            <CardTitle>{t('cms.content.type')}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-4 md:grid-cols-2">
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
          </CardContent>
        </Card>
      </form>

      {typeById && (
        <Card>
          <CardHeader>
            <CardTitle>{t('cms.taxonomies.title')}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <p className="text-sm text-muted-foreground">{t('cms.content.typeTaxonomiesDescription')}</p>
            {allTaxonomies.length === 0 ? (
              <p className="text-sm text-muted-foreground">{t('cms.taxonomies.noResults')}</p>
            ) : (
              allTaxonomies.map((taxonomy) => {
                const attached = attachedIds.has(taxonomy.id);
                return (
                  <label key={taxonomy.id} className="flex items-center justify-between gap-3 rounded-md border p-3">
                    <span className="flex items-center gap-3">
                      <Checkbox
                        checked={attached}
                        disabled={attachMutation.isPending}
                        onCheckedChange={(checked) =>
                          attachMutation.mutate({ taxonomyId: taxonomy.id, attach: checked === true })
                        }
                      />
                      <span>
                        <span className="block text-sm font-medium">{taxonomy.name}</span>
                        <span className="block text-xs text-muted-foreground">{taxonomy.slug}</span>
                      </span>
                    </span>
                    <span className="flex items-center gap-2">
                      {taxonomy.hierarchical && <Badge variant="secondary">{t('cms.taxonomies.hierarchical')}</Badge>}
                      {attached && (
                        <Button variant="ghost" size="sm" asChild>
                          <Link to={`/content/type/${typeById.slug}/taxonomy/${taxonomy.slug}`}>
                            <Plus className="h-4 w-4 mr-1" />
                            {t('cms.taxonomies.terms')}
                          </Link>
                        </Button>
                      )}
                    </span>
                  </label>
                );
              })
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
