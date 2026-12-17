import { useState, useEffect } from 'react';
import { useParams, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowLeft, Save, Eye, Tag, Image, Globe, AlertTriangle, Languages, ExternalLink, RotateCcw, Check, Megaphone } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { DynamicFields } from '@/components/content/DynamicFields';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Separator } from '@/components/ui/separator';
import { Badge } from '@/components/ui/badge';
import { Checkbox } from '@/components/ui/checkbox';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { useQuery, useMutation, useQueryClient, useQueries } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { useToast } from '@/hooks/useToast';
import { cn, formatDate, slugify } from '@/lib/utils';
import { PublishScheduler } from '@/components/scheduler/PublishScheduler';
import { TranslationsTab } from '@/components/i18n/TranslationsTab';
import { PreviewTokenModal } from '@/components/preview/PreviewTokenModal';
import { z } from 'zod';

import { useTranslation } from '@/hooks/useTranslation';
import { useTranslations } from '@/hooks/useTranslations';
import { useConfirm } from '@/hooks/useConfirm';
import { useAuth } from '@/hooks/useAuth';
import { useContentTypes, pluralLabelOf, singularLabelOf } from '@/hooks/useContentTypes';
import { renderMetaBoxes } from '@/lib/component-registry.tsx';
import { BlocksEditor } from '@/components/blocks/BlocksEditor';
import { CollaborativeEditor } from '@/components/blocks/CollaborativeEditor';

// Client-side validation schema mirroring backend
const contentCreateSchema = z.object({
  contentTypeId: z.string().uuid({ message: 'content.typeRequired' }),
  title: z.string().min(1, { message: 'content.titleRequired' }).max(500),
  slug: z.string().min(1).max(500).optional(),
  excerpt: z.string().optional(),
  body: z.record(z.string(), z.unknown()).default({}),
  status: z.enum(['DRAFT', 'PUBLISHED', 'TRASHED', 'PENDING']).default('DRAFT'),
  seo: z.record(z.string(), z.unknown()).default({}),
  featuredImageId: z.string().uuid().optional(),
  locale: z.string().default('pt-BR'),
  meta: z.record(z.string(), z.unknown()).default({}),
  termIds: z.array(z.string().uuid()).optional(),
});

interface Content {
  id: string;
  contentTypeId: string;
  title: string;
  slug: string;
  excerpt: string | null;
  body: Record<string, unknown>;
  status: 'DRAFT' | 'PUBLISHED' | 'TRASHED' | 'PENDING';
  seo: Record<string, unknown>;
  featuredImageId: string | null;
  featuredImage?: { id: string; url: string; altText: string | null } | null;
  publishedAt: string | null;
  updatedAt: string;
  fields?: Record<string, unknown>;
  locale: string;
  terms?: Array<{
    term: { id: string; name: string; slug: string; taxonomy: { id: string; name: string; slug: string } };
  }>;
}

interface MediaPickerItem {
  id: string;
  url: string;
  originalFilename: string;
  mimeType: string;
  altText: string | null;
}

interface TaxonomyTerm {
  id: string;
  name: string;
  slug: string;
}

export function ContentEditPage() {
  const { t } = useTranslation();
  const { id, typeId, typeSlug } = useParams();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const typeSlugParam = searchParams.get('type');
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const { user } = useAuth();
  const { translations } = useTranslations(id);
  const [lockUnavailable, setLockUnavailable] = useState(false);

  const { data: collaborationConfig } = useQuery({
    queryKey: ['collaboration-config'],
    queryFn: async () => {
      const response = await api.get('/api/v1/collaboration/config');
      return response.data as { enabled: boolean };
    },
    staleTime: 60_000,
  });

  const { data: blocks = [] } = useQuery({
    queryKey: ['content-blocks', id],
    enabled: Boolean(id),
    queryFn: async () => {
      const response = await api.get(`/api/v1/blocks?contentId=${id}`);
      return (response.data.data ?? []) as Array<{
        id: string;
        name: string;
        type: string;
        content: Record<string, unknown>;
        orderPosition: number;
      }>;
    },
  });
  const isEditing = !!id;

  useEffect(() => {
    if (!id) return;

    let mounted = true;
    void api.post(`/api/v1/content/${id}/lock`).catch((error) => {
      if (!mounted) return;
      if (error?.response?.status === 409) {
        setLockUnavailable(true);
        toast.error(t('common.error'));
      }
    });

    return () => {
      mounted = false;
      void api.delete(`/api/v1/content/${id}/lock`).catch(() => undefined);
    };
  }, [id, t, toast]);

  // Preview modal state
  const [showPreviewModal, setShowPreviewModal] = useState(false);
  const [showMediaPicker, setShowMediaPicker] = useState(false);
  const [featuredImageUrl, setFeaturedImageUrl] = useState('');

  interface FormState {
    contentTypeId: string;
    title: string;
    slug: string;
    excerpt: string;
    body: Record<string, unknown>;
    status: 'DRAFT' | 'PUBLISHED' | 'TRASHED' | 'PENDING';
    seo: Record<string, unknown> & {
      title: string;
      description: string;
      ogImage: string;
      ogTitle: string;
      ogDescription: string;
      twitterCard: string;
    };
    featuredImageId: string;
    termIds: string[];
    meta: Record<string, unknown>;
  }

  const [formData, setFormData] = useState<FormState>({
    contentTypeId: typeId || '',
    title: '',
    slug: '',
    excerpt: '',
    body: {},
    status: 'DRAFT',
    seo: { title: '', description: '', ogImage: '', ogTitle: '', ogDescription: '', twitterCard: 'summary_large_image' },
    featuredImageId: '',
    termIds: [],
    meta: {},
  });

  // Field-level validation errors
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  const validateField = (name: string, value: unknown) => {
    try {
      // Validate individual field against schema
      const fieldSchema = contentCreateSchema.shape[name as keyof typeof contentCreateSchema.shape];
      if (fieldSchema) {
        fieldSchema.parse(value);
        setFieldErrors(prev => ({ ...prev, [name]: '' }));
      }
    } catch (error) {
      if (error instanceof z.ZodError) {
        setFieldErrors(prev => ({ ...prev, [name]: error.issues[0]?.message || t('common.error') }));
      }
    }
  };

  const validateForm = (data: FormState): boolean => {
    try {
      contentCreateSchema.parse(data);
      setFieldErrors({});
      return true;
    } catch (error) {
      if (error instanceof z.ZodError) {
        const errors: Record<string, string> = {};
        error.issues.forEach((err) => {
          const path = err.path.join('.');
          errors[path] = err.message;
        });
        setFieldErrors(errors);
      }
      return false;
    }
  };

  const { data: content } = useQuery({
    queryKey: ['content', id],
    queryFn: async () => {
      const response = await api.get(`/api/v1/content/${id}`);
      return response.data.data as Content;
    },
    enabled: isEditing,
  });

  const { data: contentTypes = [] } = useContentTypes();

  // Resolve `:typeSlug`, the legacy `?type=<slug>` query or `:typeId` into a type.
  const currentType =
    contentTypes.find((type) => type.id === content?.contentTypeId) ??
    contentTypes.find((type) => type.slug === typeSlug) ??
    contentTypes.find((type) => type.slug === typeSlugParam) ??
    contentTypes.find((type) => type.id === typeId) ??
    contentTypes.find((type) => type.id === formData.contentTypeId);

  useEffect(() => {
    if (isEditing || !currentType || formData.contentTypeId) return;
    setFormData((prev) => ({ ...prev, contentTypeId: currentType.id }));
  }, [isEditing, currentType, formData.contentTypeId]);

  const contentTypeSupports = currentType?.supports || {};

  // Centralized feature support checks
  const supports = {
    richText: contentTypeSupports.rich_text !== false,
    blocks: contentTypeSupports.blocks !== false,
    scheduling: contentTypeSupports.scheduling !== false,
    seo: contentTypeSupports.seo !== false,
    translations: contentTypeSupports.translations !== false,
    revisions: contentTypeSupports.revisions !== false,
    comments: contentTypeSupports.comments !== false,
    publish: contentTypeSupports.publish !== false,
  };

  // Only the taxonomies attached to this content type are offered.
  const taxonomies = currentType?.taxonomies ?? [];

  const termQueries = useQueries({
    queries: taxonomies.map((taxonomy) => ({
      queryKey: ['taxonomy-terms', taxonomy.id],
      queryFn: async () => {
        const response = await api.get(`/api/v1/taxonomies/${taxonomy.id}/terms?limit=100`);
        return (response.data.data ?? []) as TaxonomyTerm[];
      },
    })),
  });

  const [mediaPage, setMediaPage] = useState(1);
  const mediaLimit = 20;

  // Reset media page when modal opens/closes
  useEffect(() => {
    setMediaPage(1);
  }, [showMediaPicker]);

  const { data: mediaResponse, isLoading: isMediaLoading } = useQuery({
    queryKey: ['media-picker', mediaPage],
    enabled: showMediaPicker,
    queryFn: async () => {
      const response = await api.get(`/api/v1/media?limit=${mediaLimit}&page=${mediaPage}`);
      return response.data as { data: MediaPickerItem[]; pagination: { page: number; limit: number; total: number; totalPages: number } };
    },
  });

  const mediaItems = mediaResponse?.data ?? [];
  const mediaPagination = mediaResponse?.pagination;
  const imageItems = mediaItems.filter((item) => item.mimeType.startsWith('image/'));

  useEffect(() => {
    if (content) {
      setFormData({
        contentTypeId: content.contentTypeId,
        title: content.title,
        slug: content.slug,
        excerpt: content.excerpt || '',
        body: content.body,
        status: content.status,
        seo: content.seo as FormState['seo'],
        featuredImageId: content.featuredImageId || '',
        termIds: (content.terms ?? []).map((entry) => entry.term.id),
        meta: content.fields ?? {},
      });
      setFeaturedImageUrl(content.featuredImage?.url ?? '');
    } else if (typeId && !isEditing) {
      setFormData(prev => ({ ...prev, contentTypeId: typeId }));
    }
  }, [content, typeId, isEditing]);

  // Auto-generate slug from title
  useEffect(() => {
    if (!isEditing && formData.title) {
      setFormData(prev => ({ ...prev, slug: slugify(prev.title) }));
    }
  }, [formData.title, isEditing]);

  const saveMutation = useMutation({
    mutationFn: (data: typeof formData) => {
      const payload = {
        ...data,
        featuredImageId: data.featuredImageId || undefined,
      };
      return isEditing
        ? api.put(`/api/v1/content/${id}`, payload)
        : api.post('/api/v1/content', payload);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['content'] });
      toast.success(isEditing ? t('toast.updated') : t('toast.created'));
      navigate(currentType ? `/content/type/${currentType.slug}` : '/content');
    },
    onError: (error: { response?: { data?: { errors?: Record<string, string>; message?: string } } }) => {
      const responseData = error.response?.data;
      if (responseData?.errors) {
        // Backend returned field-level validation errors
        setFieldErrors(responseData.errors);
        toast.error(t('validation.fixErrors'));
      } else {
        toast.error(responseData?.message || t('common.error'));
      }
    },
  });

  const publishMutation = useMutation({
    mutationFn: (contentId: string) => api.post(`/api/v1/content/${contentId}/publish`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['content'] });
      toast.success(t('toast.published'));
    },
    onError: () => toast.error(t('toast.error')),
  });

  const unpublishMutation = useMutation({
    mutationFn: (contentId: string) => api.post(`/api/v1/content/${contentId}/unpublish`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['content'] });
      toast.success(t('toast.unpublished'));
    },
    onError: () => toast.error(t('toast.error')),
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (validateForm(formData)) {
      saveMutation.mutate(formData);
    } else {
      toast.error(t('validation.fixErrors'));
    }
  };

  const handlePublish = () => {
    if (isEditing) {
      publishMutation.mutate(id!);
      setFormData(prev => ({ ...prev, status: 'PUBLISHED' }));
    }
  };

  const handleUnpublish = () => {
    if (isEditing) {
      unpublishMutation.mutate(id!);
      setFormData(prev => ({ ...prev, status: 'DRAFT' }));
    }
  };

  const handleOpenPreview = (url: string) => {
    window.open(url, '_blank');
  };

  const handlePreviewClick = () => {
    if (isEditing) {
      setShowPreviewModal(true);
    }
  };

  const backHref = currentType ? `/content/type/${currentType.slug}` : '/content';
  const typeItemLabel = currentType ? singularLabelOf(currentType) : t('nav.content');

  return (
    <div className="container mx-auto px-4 py-6">
      {/* Header */}
      <div className="mb-6">
        <Link to={backHref} className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground mb-4">
          <ArrowLeft className="h-4 w-4" />
          {t('common.back')}
        </Link>
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold">
              {isEditing
                ? t('content.editItem', { name: typeItemLabel })
                : t('sidebar.newOf', { name: typeItemLabel })}
            </h1>
            <p className="text-muted-foreground">{isEditing ? t('content.editDescription') : t('content.createDescription')}</p>
          </div>
          <div className="flex items-center gap-2">
            {isEditing && formData.status === 'PUBLISHED' && (
              <Link to={`/${formData.slug}`} target="_blank" className="btn btn-outline">
                <Eye className="h-4 w-4 mr-2" />
                {t('common.preview')}
              </Link>
            )}
            {isEditing && (
              <Button
                variant="outline"
                onClick={handlePreviewClick}
                className="gap-2"
              >
                <ExternalLink className="h-4 w-4" />
                {t('common.preview')}
              </Button>
            )}
            <Button type="submit" form="content-form" disabled={saveMutation.isPending || lockUnavailable || !formData.contentTypeId} className="btn btn-primary">
              <Save className="h-4 w-4 mr-2" />
              {saveMutation.isPending ? t('common.saving') : t('common.save')}
            </Button>
          </div>
        </div>
      </div>

      <form id="content-form" onSubmit={handleSubmit} className="space-y-6">
        {/* Main Content */}
        <div className="grid gap-6 lg:grid-cols-3">
          <div className="lg:col-span-2 space-y-6">
            {/* Title & Slug */}
            <Card>
              <CardContent className="pt-6">
                <div className="space-y-4">
                  {!isEditing && (
                    <div>
                      <label className="block text-sm font-medium mb-1">{t('content.type')}</label>
                      {currentType ? (
                        <div className="flex h-10 items-center gap-2 rounded-md border border-input bg-muted/40 px-3">
                          <Badge variant="secondary">{pluralLabelOf(currentType)}</Badge>
                          <span className="text-xs text-muted-foreground">{currentType.slug}</span>
                        </div>
                      ) : (
                        <Select
                          value={formData.contentTypeId}
                          onValueChange={(value) => {
                            setFormData((prev) => ({ ...prev, contentTypeId: value }));
                            validateField('contentTypeId', value);
                          }}
                        >
                          <SelectTrigger className={fieldErrors.contentTypeId ? 'border-red-500' : ''}>
                            <SelectValue placeholder={t('content.selectType')} />
                          </SelectTrigger>
                          <SelectContent>
                            {contentTypes.map((type) => (
                              <SelectItem key={type.id} value={type.id}>
                                {pluralLabelOf(type)}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      )}
                      {fieldErrors.contentTypeId && <p className="mt-1 text-sm text-red-500">{t(fieldErrors.contentTypeId)}</p>}
                    </div>
                  )}
                  <div>
                    <label className="block text-sm font-medium mb-1">{t('common.title')} *</label>
                    <Input
                      value={formData.title}
                      onChange={(e) => {
                        setFormData(prev => ({ ...prev, title: e.target.value }));
                        validateField('title', e.target.value);
                      }}
                      placeholder={t('content.enterTitle')}
                      required
                      className={`text-xl ${fieldErrors.title ? 'border-red-500' : ''}`}
                      aria-invalid={fieldErrors.title ? 'true' : 'false'}
                      aria-describedby={fieldErrors.title ? 'title-error' : undefined}
                    />
                    {fieldErrors.title && <p id="title-error" className="mt-1 text-sm text-red-500">{t(fieldErrors.title)}</p>}
                  </div>
                  <div>
                    <label className="block text-sm font-medium mb-1">Slug</label>
                    <div className="flex items-center gap-2">
                      <span className="px-3 py-2 bg-muted rounded-lg text-sm text-muted-foreground">/</span>
                      <Input
                        value={formData.slug}
                        onChange={(e) => {
                          const slug = slugify(e.target.value);
                          setFormData(prev => ({ ...prev, slug }));
                          validateField('slug', slug);
                        }}
                        placeholder={t('content.slugAuto')}
                        className={`flex-1 ${fieldErrors.slug ? 'border-red-500' : ''}`}
                        aria-invalid={fieldErrors.slug ? 'true' : 'false'}
                        aria-describedby={fieldErrors.slug ? 'slug-error' : undefined}
                      />
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => setFormData(prev => ({ ...prev, slug: slugify(prev.title) }))}
                        aria-label={t('content.regenerateSlug')}
                        disabled={!formData.title}
                      >
                        <RotateCcw className="h-4 w-4" />
                      </Button>
                    </div>
                    {fieldErrors.slug && <p id="slug-error" className="mt-1 text-sm text-red-500">{t(fieldErrors.slug)}</p>}
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Excerpt */}
            <Card>
              <CardHeader>
                <CardTitle>Excerpt</CardTitle>
              </CardHeader>
              <CardContent>
                <Textarea
                  value={formData.excerpt}
                  onChange={(e) => setFormData(prev => ({ ...prev, excerpt: e.target.value }))}
                  placeholder={t('content.excerptPlaceholder')}
                  rows={3}
                />
              </CardContent>
            </Card>

            {/* Body / Editor - Collaborative Editing */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Globe className="h-4 w-4" />
                  {t('nav.content')} (Collaborative editing)
                </CardTitle>
              </CardHeader>
              <CardContent className="p-0">
                <CollaborativeEditor
                  contentId={id || `new-${formData.contentTypeId || 'temp'}`}
                  content={formData.body as Record<string, unknown>}
                  onChange={(body) => setFormData((prev) => ({ ...prev, body }))}
                  user={{
                    id: user?.id ?? 'current-user',
                    name: user?.name || user?.email || t('collab.currentUser'),
                    color: '#2563eb',
                  }}
                  enabled={supports.richText && (collaborationConfig?.enabled ?? true)}
                />
              </CardContent>
            </Card>

            <DynamicFields
              contentId={id}
              value={formData.meta}
              onChange={(meta) => setFormData((prev) => ({ ...prev, meta }))}
            />
          </div>

          {/* Sidebar */}
          <div className="space-y-6">
            {/* Publish Panel */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Megaphone className="h-4 w-4 text-blue-600 dark:text-blue-400" aria-hidden="true" />
                  {t('common.publish')}
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="font-medium">{t('common.status')}</p>
                    <p className="text-sm text-muted-foreground">
                      {formData.status === 'PUBLISHED' ? t('common.published') : formData.status === 'DRAFT' ? t('common.draft') : t('common.trashed')}
                    </p>
                  </div>
                  <Badge className={cn(
                    formData.status === 'PUBLISHED' && 'bg-green-100 text-green-800',
                    formData.status === 'DRAFT' && 'bg-yellow-100 text-yellow-800',
                    formData.status === 'TRASHED' && 'bg-red-100 text-red-800'
                  )}>
                    {formData.status === 'PUBLISHED' ? t('common.published') : formData.status === 'DRAFT' ? t('common.draft') : t('common.trashed')}
                  </Badge>
                </div>

                <Separator />

                {supports.publish && (
                  <>
                    {formData.status === 'PUBLISHED' ? (
                      <Button variant="outline" onClick={handleUnpublish} disabled={unpublishMutation.isPending} className="w-full">
                        {t('common.unpublish')}
                      </Button>
                    ) : (
                      <Button onClick={handlePublish} disabled={publishMutation.isPending} className="w-full">
                        {t('common.publish')}
                      </Button>
                    )}
                  </>
                )}
              </CardContent>
            </Card>

            {/* Scheduling Panel */}
            {isEditing && supports.scheduling && (
              <PublishScheduler
                contentId={id!}
                currentStatus={formData.status}
              />
            )}

            {/* SEO Panel */}
            {supports.seo && (
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Globe className="h-4 w-4" />
                    {t('content.seo')}
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div>
                    <label className="block text-sm font-medium mb-1">{t('common.title')} SEO</label>
                    <Input
                      value={formData.seo.title}
                      onChange={(e) => setFormData(prev => ({ ...prev, seo: { ...prev.seo, title: e.target.value } }))}
                      placeholder={t('common.title')}
                      maxLength={60}
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium mb-1">{t('content.seoDescription')}</label>
                    <Textarea
                      value={formData.seo.description}
                      onChange={(e) => setFormData(prev => ({ ...prev, seo: { ...prev.seo, description: e.target.value } }))}
                      placeholder={t('content.seoDescPlaceholder')}
                      maxLength={160}
                      rows={3}
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium mb-1">{t('content.ogImage')}</label>
                    <Input
                      value={formData.seo.ogImage}
                      onChange={(e) => setFormData(prev => ({ ...prev, seo: { ...prev.seo, ogImage: e.target.value } }))}
                      placeholder={t('content.ogImagePlaceholder')}
                    />
                  </div>
                </CardContent>
              </Card>
            )}

            {/* Featured Image */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Image className="h-4 w-4" />
                  {t('content.featuredImage')}
                </CardTitle>
              </CardHeader>
              <CardContent>
                {formData.featuredImageId && featuredImageUrl ? (
                  <div className="space-y-2">
                    <img
                      src={featuredImageUrl}
                      alt={t('content.featuredImage')}
                      className="w-full aspect-video object-cover rounded-lg border"
                    />
                    <div className="flex gap-2">
                      <Button type="button" variant="outline" size="sm" onClick={() => setShowMediaPicker(true)}>
                        {t('content.changeImage')}
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => {
                          setFormData((prev) => ({ ...prev, featuredImageId: '' }));
                          setFeaturedImageUrl('');
                        }}
                      >
                        {t('common.remove')}
                      </Button>
                    </div>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setShowMediaPicker(true)}
                    className="w-full border-2 border-dashed rounded-lg p-8 text-center hover:border-primary transition-colors"
                  >
                    <Image className="mx-auto h-12 w-12 text-muted-foreground mb-4" />
                    <span className="block text-muted-foreground">{t('content.clickToChooseImage')}</span>
                    <span className="mt-2 inline-flex items-center justify-center rounded-md border border-input bg-background px-3 py-1.5 text-sm font-medium">
                      {t('content.selectFromLibrary')}
                    </span>
                  </button>
                )}
              </CardContent>
            </Card>

            {/* Categories/Tags */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Tag className="h-4 w-4" />
                  {t('content.categoriesAndTags')}
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                {taxonomies.length === 0 ? (
                  <p className="text-sm text-muted-foreground">{t('taxonomies.noResults')}</p>
                ) : (
                  taxonomies.map((taxonomy, index) => {
                    const terms = termQueries[index]?.data ?? [];
                    return (
                      <div key={taxonomy.id} className="space-y-2">
                        <p className="text-sm font-medium">{taxonomy.name}</p>
                        {terms.length === 0 ? (
                          <p className="text-xs text-muted-foreground">{t('taxonomies.noTerms')}</p>
                        ) : (
                          <div className="space-y-1.5">
                            {terms.map((term) => (
                              <label key={term.id} className="flex items-center gap-2 text-sm">
                                <Checkbox
                                  checked={formData.termIds.includes(term.id)}
                                  onCheckedChange={(checked) => setFormData((prev) => ({
                                    ...prev,
                                    termIds: checked
                                      ? Array.from(new Set([...prev.termIds, term.id]))
                                      : prev.termIds.filter((termId) => termId !== term.id),
                                  }))}
                                />
                                {term.name}
                              </label>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })
                )}
              </CardContent>
            </Card>

            {/* Plugin Meta Boxes */}
            <MetaBoxSlots context="side" />

          </div>
        </div>
      </form>

      {/* Tabs for Translations (only when editing and supported) */}
      {isEditing && supports.translations && (
        <div className="mt-6">
          <Tabs defaultValue="translations" className="w-full">
            <TabsList className="grid w-full grid-cols-3">
              <TabsTrigger value="translations">
                <Languages className="h-4 w-4 mr-2" />
                {t('translations.title')}
              </TabsTrigger>
              {supports.revisions && (
                <TabsTrigger value="revisions">
                  <RotateCcw className="h-4 w-4 mr-2" />
                  {t('revisions.title')}
                </TabsTrigger>
              )}
              {supports.comments && (
                <TabsTrigger value="comments">
                  <AlertTriangle className="h-4 w-4 mr-2" />
                  {t('comments.title')}
                </TabsTrigger>
              )}
            </TabsList>

            <TabsContent value="translations" className="pt-4">
              <TranslationsTab
                contentId={id!}
                currentLocale={content?.locale || 'pt-BR'}
                onNavigateToTranslation={(locale) => {
                  const translation = translations.find((item) => item.locale === locale);
                  const translationId = translation?.content?.id;
                  if (translationId && translationId !== id) {
                    navigate(`/content/edit/${translationId}`);
                  } else {
                    toast.info(t('translations.translationCreated'));
                  }
                }}
              />
            </TabsContent>
            {supports.revisions && (
              <TabsContent value="revisions" className="pt-4">
                <ContentRevisionsTab contentId={id!} />
              </TabsContent>
            )}
            {supports.comments && (
              <TabsContent value="comments" className="pt-4">
                <ContentCommentsTab contentId={id!} />
              </TabsContent>
            )}
          </Tabs>
        </div>
      )}

      {/* Media Picker Modal */}
      <Dialog open={showMediaPicker} onOpenChange={setShowMediaPicker}>
        <DialogContent className="max-w-4xl">
          <DialogHeader>
            <DialogTitle>{t('media.selectImage')}</DialogTitle>
          </DialogHeader>
          {isMediaLoading ? (
            <p className="text-sm text-muted-foreground py-8 text-center">{t('media.loadingImages')}</p>
          ) : imageItems.length === 0 ? (
            <p className="text-sm text-muted-foreground py-8 text-center">
              {t('media.noImagesFound')}
            </p>
          ) : (
            <>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 max-h-[60vh] overflow-y-auto">
                {imageItems.map((item) => (
                  <button
                    type="button"
                    key={item.id}
                    onClick={() => {
                      setFormData((prev) => ({ ...prev, featuredImageId: item.id }));
                      setFeaturedImageUrl(item.url);
                      setShowMediaPicker(false);
                    }}
                    className={cn(
                      'rounded-lg overflow-hidden border-2 transition-colors',
                      formData.featuredImageId === item.id
                        ? 'border-primary'
                        : 'border-transparent hover:border-muted-foreground/40'
                    )}
                  >
                    <img
                      src={item.url}
                      alt={item.altText ?? item.originalFilename}
                      className="w-full h-28 object-cover"
                    />
                  </button>
                ))}
              </div>
              {mediaPagination && mediaPagination.totalPages > 1 && (
                <div className="flex items-center justify-between mt-4 pt-4 border-t">
                  <p className="text-sm text-muted-foreground">
                    {t('media.page')} {mediaPagination.page} {t('common.of')} {mediaPagination.totalPages}
                    ({mediaPagination.total} {t('media.total')})
                  </p>
                  <div className="flex gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setMediaPage(p => Math.max(1, p - 1))}
                      disabled={mediaPagination.page <= 1}
                    >
                      {t('common.previous')}
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setMediaPage(p => Math.min(mediaPagination.totalPages, p + 1))}
                      disabled={mediaPagination.page >= mediaPagination.totalPages}
                    >
                      {t('common.next')}
                    </Button>
                  </div>
                </div>
              )}
            </>
          )}
        </DialogContent>
      </Dialog>

      {/* Preview Token Modal */}
      <PreviewTokenModal
        contentId={id!}
        contentTitle={formData.title || t('content.newContent')}
        isOpen={showPreviewModal}
        onClose={() => setShowPreviewModal(false)}
        onOpenPreview={handleOpenPreview}
      />

      {/* Blocks Editor (only when editing and content type supports blocks) */}
      {isEditing && supports.blocks && (
        <div className="mt-8">
          <BlocksEditor
            contentId={id!}
            blocks={blocks}
            onBlocksChange={() => {
              queryClient.invalidateQueries({ queryKey: ['content-blocks', id] });
            }}
          />
        </div>
      )}
    </div>
  );
}

interface ContentRevision {
  id: string;
  title: string | null;
  status: string;
  changeSummary: string | null;
  createdAt: string;
  author: { name: string | null; email: string } | null;
}

function ContentRevisionsTab({ contentId }: { contentId: string }) {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const { confirm } = useConfirm();
  const { t } = useTranslation();

  const { data, isLoading } = useQuery({
    queryKey: ['content-revisions', contentId],
    queryFn: async () => {
      const response = await api.get(`/api/v1/revisions/content/${contentId}/revisions?limit=50`);
      return response.data as { data: ContentRevision[] };
    },
  });

  const restoreMutation = useMutation({
    mutationFn: (revisionId: string) =>
      api.post(`/api/v1/revisions/content/${contentId}/revisions/${revisionId}/restore`, { revisionId }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['content-revisions', contentId] });
      toast.success(t('revisions.restored'));
    },
    onError: () => toast.error(t('toast.error')),
  });

  const revisions = data?.data ?? [];

  if (isLoading) {
    return <p className="text-sm text-muted-foreground">{t('revisions.loading')}</p>;
  }

  if (revisions.length === 0) {
    return <p className="text-sm text-muted-foreground">{t('revisions.noRevisions')}</p>;
  }

  return (
    <div className="space-y-2">
      {revisions.map((revision) => (
        <div key={revision.id} className="flex items-center justify-between gap-3 border rounded-lg p-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <Badge variant="secondary" className="text-xs">{revision.status}</Badge>
              <span className="text-sm font-medium truncate">{revision.title || 'Untitled'}</span>
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              {formatDate(revision.createdAt)} · {revision.author?.name || revision.author?.email || t('common.unknown')}
              {revision.changeSummary ? ` · ${revision.changeSummary}` : ''}
            </p>
          </div>
          <Button
            variant="outline"
            size="sm"
            disabled={restoreMutation.isPending}
            onClick={() =>
              confirm({
                title: t('content.restoreRevisionTitle'),
                description: t('content.restoreRevisionConfirm'),
                onConfirm: () => restoreMutation.mutate(revision.id),
              })
            }
          >
            <RotateCcw className="h-4 w-4 mr-1" />
            {t('revisions.restore')}
          </Button>
        </div>
      ))}
    </div>
  );
}

interface ContentComment {
  id: string;
  authorName: string;
  authorEmail: string;
  body?: string;
  excerpt?: string;
  status: 'PENDING' | 'APPROVED' | 'SPAM' | 'TRASHED';
  createdAt: string;
  author: { name: string | null; email: string } | null;
}

function ContentCommentsTab({ contentId }: { contentId: string }) {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const { t } = useTranslation();

  const { data, isLoading } = useQuery({
    queryKey: ['content-comments', contentId],
    queryFn: async () => {
      const response = await api.get(`/api/v1/comments?contentId=${contentId}&limit=100`);
      return response.data as { data: ContentComment[] };
    },
  });

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ['content-comments', contentId] });

  const approveMutation = useMutation({
    mutationFn: (commentId: string) => api.post(`/api/v1/comments/${commentId}/approve`),
    onSuccess: () => {
      invalidate();
      toast.success(t('comments.approved'));
    },
    onError: () => toast.error(t('toast.error')),
  });

  const spamMutation = useMutation({
    mutationFn: (commentId: string) => api.post(`/api/v1/comments/${commentId}/spam`),
    onSuccess: () => {
      invalidate();
      toast.success(t('comments.markedAsSpam'));
    },
    onError: () => toast.error(t('toast.error')),
  });

  const comments = data?.data ?? [];

  if (isLoading) {
    return <p className="text-sm text-muted-foreground">{t('comments.loading')}</p>;
  }

  if (comments.length === 0) {
    return <p className="text-sm text-muted-foreground">{t('comments.noComments')}</p>;
  }

  const statusVariant = (status: ContentComment['status']) => {
    if (status === 'APPROVED') return 'default' as const;
    if (status === 'SPAM' || status === 'TRASHED') return 'destructive' as const;
    return 'secondary' as const;
  };

  return (
    <div className="space-y-3">
      {comments.map((comment) => (
        <div key={comment.id} className="border rounded-lg p-3 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <Badge variant={statusVariant(comment.status)} className="text-xs">{comment.status}</Badge>
              <span className="text-sm font-medium truncate">
                {comment.author?.name || comment.authorName}
              </span>
              <span className="text-xs text-muted-foreground truncate">{comment.author?.email || comment.authorEmail}</span>
            </div>
            <span className="text-xs text-muted-foreground whitespace-nowrap">{formatDate(comment.createdAt)}</span>
          </div>
          <p className="text-sm">{comment.body || comment.excerpt || '—'}</p>
          <div className="flex gap-2">
            {comment.status !== 'APPROVED' && (
              <Button size="sm" variant="outline" onClick={() => approveMutation.mutate(comment.id)} disabled={approveMutation.isPending}>
                <Check className="h-4 w-4 mr-1" />
                {t('comments.approve')}
              </Button>
            )}
            {comment.status !== 'SPAM' && (
              <Button size="sm" variant="outline" onClick={() => spamMutation.mutate(comment.id)} disabled={spamMutation.isPending}>
                <AlertTriangle className="h-4 w-4 mr-1" />
                {t('comments.spam')}
              </Button>
            )}
          </div>
        </div>
      ))}
    </div>
  );
}
/**
 * Plugin meta boxes use hooks, so they need their own component. Calling
 * `renderMetaBoxes()` inside ContentEditPage changed the hook order between
 * renders.
 */
function MetaBoxSlots({ context }: { context: string }) {
  return (
    <div className="space-y-4">
      {renderMetaBoxes(context).map((box, index) => (
        <div key={`plugin-meta-${index}`}>{box}</div>
      ))}
    </div>
  );
}
