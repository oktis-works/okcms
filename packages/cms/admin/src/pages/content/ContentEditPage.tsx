import { useState, useEffect } from 'react';
import { useParams, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowLeft, Save, Eye, Tag, Image, Globe, AlertTriangle, Languages, ExternalLink, RotateCcw, Check } from 'lucide-react';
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

import { useTranslation } from '@/hooks/useTranslation';
import { useTranslations } from '@/hooks/useTranslations';
import { useConfirm } from '@/hooks/useConfirm';
import { useAuth } from '@/hooks/useAuth';
import { renderMetaBoxes } from '@/lib/component-registry.tsx';
import { BlocksEditor } from '@/components/blocks/BlocksEditor';
import { CollaborativeEditor } from '@/components/blocks/CollaborativeEditor';

import { tr } from '@/lib/translate';
interface ContentType {
  id: string;
  name: string;
  slug: string;
  supports: Record<string, boolean>;
}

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

interface Taxonomy {
  id: string;
  name: string;
  slug: string;
}

interface TaxonomyTerm {
  id: string;
  name: string;
  slug: string;
}

export function ContentEditPage() {
  const { t } = useTranslation();
  const { id, typeId } = useParams();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const typeSlugParam = searchParams.get('type');
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const { user } = useAuth();
  const { translations } = useTranslations(id);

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

  const { data: content } = useQuery({
    queryKey: ['content', id],
    queryFn: async () => {
      const response = await api.get(`/api/v1/content/${id}`);
      return response.data.data as Content;
    },
    enabled: isEditing,
  });

  const { data: contentTypes = [] } = useQuery({
    queryKey: ['content-types-list'],
    queryFn: async () => {
      const response = await api.get('/api/v1/content/types/list');
      return (response.data.data ?? []) as ContentType[];
    },
    enabled: !isEditing,
  });

  // Resolve ?type=<slug> or the optional :typeId route param into a content type id.
  useEffect(() => {
    if (isEditing || contentTypes.length === 0 || formData.contentTypeId) return;
    const match = contentTypes.find((type) => type.slug === typeSlugParam || type.id === typeId);
    if (match) {
      setFormData((prev) => ({ ...prev, contentTypeId: match.id }));
    }
  }, [isEditing, contentTypes, typeSlugParam, typeId, formData.contentTypeId]);

  // Fetch content type to get supports for feature gating
  const contentTypeId = content?.contentTypeId || typeId || formData.contentTypeId || '';
  const { data: contentType } = useQuery({
    queryKey: ['content-type', contentTypeId],
    queryFn: async () => {
      const response = await api.get(`/api/v1/content/types/${contentTypeId}`);
      return response.data.data as ContentType;
    },
    enabled: !!contentTypeId,
  });

  const contentTypeSupports = contentType?.supports || {};

  const { data: taxonomies = [] } = useQuery({
    queryKey: ['taxonomies-all'],
    queryFn: async () => {
      const response = await api.get('/api/v1/taxonomies?limit=100');
      return (response.data.data ?? []) as Taxonomy[];
    },
  });

  const termQueries = useQueries({
    queries: taxonomies.map((taxonomy) => ({
      queryKey: ['taxonomy-terms', taxonomy.id],
      queryFn: async () => {
        const response = await api.get(`/api/v1/taxonomies/${taxonomy.id}/terms?limit=100`);
        return (response.data.data ?? []) as TaxonomyTerm[];
      },
    })),
  });

  const { data: mediaItems = [], isLoading: isMediaLoading } = useQuery({
    queryKey: ['media-picker'],
    enabled: showMediaPicker,
    queryFn: async () => {
      const response = await api.get('/api/v1/media?limit=100');
      return (response.data.data ?? []) as MediaPickerItem[];
    },
  });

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
      toast.success(isEditing ? 'Content updated' : 'Content created');
      navigate('/content');
    },
    onError: () => toast.error(tr('Failed to save')),
  });

  const publishMutation = useMutation({
    mutationFn: (contentId: string) => api.post(`/api/v1/content/${contentId}/publish`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['content'] });
      toast.success(tr('Published successfully'));
    },
    onError: () => toast.error(tr('Failed to publish')),
  });

  const unpublishMutation = useMutation({
    mutationFn: (contentId: string) => api.post(`/api/v1/content/${contentId}/unpublish`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['content'] });
      toast.success(tr('Unpublished successfully'));
    },
    onError: () => toast.error(tr('Failed to unpublish')),
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    saveMutation.mutate(formData);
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

  return (
    <div className="container mx-auto px-4 py-6">
      {/* Header */}
      <div className="mb-6">
        <Link to="/content" className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground mb-4">
          <ArrowLeft className="h-4 w-4" />
          {tr('Back')}
        </Link>
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold">{isEditing ? 'Edit' : 'New'} Content</h1>
            <p className="text-muted-foreground">{isEditing ? 'Update your content' : 'Create new content'}</p>
          </div>
          <div className="flex items-center gap-2">
            {isEditing && formData.status === 'PUBLISHED' && (
              <Link to={`/${formData.slug}`} target="_blank" className="btn btn-outline">
                <Eye className="h-4 w-4 mr-2" />
                {t('common.preview')} no site
              </Link>
            )}
            {isEditing && (
              <Button
                variant="outline"
                onClick={handlePreviewClick}
                className="gap-2"
              >
                <ExternalLink className="h-4 w-4" />
                {tr('Preview')}
              </Button>
            )}
            <Button type="submit" form="content-form" disabled={saveMutation.isPending || !formData.contentTypeId} className="btn btn-primary">
              <Save className="h-4 w-4 mr-2" />
              {saveMutation.isPending ? 'Saving...' : 'Save'}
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
                      <label className="block text-sm font-medium mb-1">{tr('Content type *')}</label>
                      <Select
                        value={formData.contentTypeId}
                        onValueChange={(value) => setFormData((prev) => ({ ...prev, contentTypeId: value }))}
                      >
                        <SelectTrigger>
                          <SelectValue placeholder={tr('Select the content type')} />
                        </SelectTrigger>
                        <SelectContent>
                          {contentTypes.map((type) => (
                            <SelectItem key={type.id} value={type.id}>
                              {type.name}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  )}
                  <div>
                    <label className="block text-sm font-medium mb-1">{t('common.title')} *</label>
                    <Input
                      value={formData.title}
                      onChange={(e) => setFormData(prev => ({ ...prev, title: e.target.value }))}
                      placeholder={tr('Enter the title')}
                      required
                      className="text-xl"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium mb-1">Slug</label>
                    <div className="flex items-center gap-2">
                      <span className="px-3 py-2 bg-muted rounded-lg text-sm text-muted-foreground">/</span>
                      <Input
                        value={formData.slug}
                        onChange={(e) => setFormData(prev => ({ ...prev, slug: slugify(e.target.value) }))}
                        placeholder={tr('slug-automatico')}
                        className="flex-1"
                      />
                    </div>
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
                  placeholder={tr('Short content summary (optional)')}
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
                  contentId={id || ''}
                  content={formData.body as Record<string, unknown>}
                  onChange={(body) => setFormData((prev) => ({ ...prev, body }))}
                  user={{
                    id: user?.id ?? 'current-user',
                    name: user?.name || user?.email || 'Current user',
                    color: '#2563eb',
                  }}
                  enabled={isEditing && (contentTypeSupports.rich_text !== false)}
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
                  <span className="p-1 rounded bg-blue-100 text-blue-600 dark:bg-blue-900/30 dark:text-blue-400">📢</span>
                  {t('common.publish')}
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="font-medium">{t('common.status')}</p>
                    <p className="text-sm text-muted-foreground">
                      {formData.status === 'PUBLISHED' ? 'Published' : formData.status === 'DRAFT' ? 'Draft' : 'Trash'}
                    </p>
                  </div>
                  <Badge className={cn(
                    formData.status === 'PUBLISHED' && 'bg-green-100 text-green-800',
                    formData.status === 'DRAFT' && 'bg-yellow-100 text-yellow-800',
                    formData.status === 'TRASHED' && 'bg-red-100 text-red-800'
                  )}>
                    {formData.status === 'PUBLISHED' ? 'Published' : formData.status === 'DRAFT' ? 'Draft' : 'Trash'}
                  </Badge>
                </div>

                <Separator />

                {(contentTypeSupports.publish !== false) && (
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
            {isEditing && (contentTypeSupports.scheduling !== false) && (
              <PublishScheduler
                contentId={id!}
                currentStatus={formData.status}
              />
            )}

            {/* SEO Panel */}
            {(contentTypeSupports.seo !== false) && (
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Globe className="h-4 w-4" />
                    {tr('SEO')}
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
                    <label className="block text-sm font-medium mb-1">{tr('SEO description')}</label>
                    <Textarea
                      value={formData.seo.description}
                      onChange={(e) => setFormData(prev => ({ ...prev, seo: { ...prev.seo, description: e.target.value } }))}
                      placeholder={tr('Description for search engines (max. 160 chars)')}
                      maxLength={160}
                      rows={3}
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium mb-1">{tr('Open Graph image')}</label>
                    <Input
                      value={formData.seo.ogImage}
                      onChange={(e) => setFormData(prev => ({ ...prev, seo: { ...prev.seo, ogImage: e.target.value } }))}
                      placeholder={tr('Image URL for sharing')}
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
                  {tr('Featured image')}
                </CardTitle>
              </CardHeader>
              <CardContent>
                {formData.featuredImageId && featuredImageUrl ? (
                  <div className="space-y-2">
                    <img
                      src={featuredImageUrl}
                      alt={tr('Featured image')}
                      className="w-full aspect-video object-cover rounded-lg border"
                    />
                    <div className="flex gap-2">
                      <Button type="button" variant="outline" size="sm" onClick={() => setShowMediaPicker(true)}>
                        {tr('Change image')}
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
                        {tr('Remove')}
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
                    <span className="block text-muted-foreground">{tr('Click to choose an image from the library')}</span>
                    <span className="mt-2 inline-flex items-center justify-center rounded-md border border-input bg-background px-3 py-1.5 text-sm font-medium">
                      {tr('Select from library')}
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
                  {tr('Categories and tags')}
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                {taxonomies.length === 0 ? (
                  <p className="text-sm text-muted-foreground">{tr('No taxonomies registered.')}</p>
                ) : (
                  taxonomies.map((taxonomy, index) => {
                    const terms = termQueries[index]?.data ?? [];
                    return (
                      <div key={taxonomy.id} className="space-y-2">
                        <p className="text-sm font-medium">{taxonomy.name}</p>
                        {terms.length === 0 ? (
                          <p className="text-xs text-muted-foreground">{tr('No terms registered.')}</p>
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
            <div className="space-y-4">
              {renderMetaBoxes('side').map((box, index) => (
                <div key={`plugin-meta-${index}`}>
                  {box}
                </div>
              ))}
            </div>

          </div>
        </div>
      </form>

      {/* Tabs for Translations (only when editing and supported) */}
      {isEditing && (contentTypeSupports.translations !== false) && (
        <div className="mt-6">
          <Tabs defaultValue="translations" className="w-full">
            <TabsList className="grid w-full grid-cols-3">
              <TabsTrigger value="translations">
                <Languages className="h-4 w-4 mr-2" />
                {tr('Translations')}
              </TabsTrigger>
              {(contentTypeSupports.revisions !== false) && (
                <TabsTrigger value="revisions">
                  <RotateCcw className="h-4 w-4 mr-2" />
                  {tr('Revisions')}
                </TabsTrigger>
              )}
              {(contentTypeSupports.comments !== false) && (
                <TabsTrigger value="comments">
                  <AlertTriangle className="h-4 w-4 mr-2" />
                  {tr('Comments')}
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
                    toast.info(tr('Translation created. Reload the page to edit it.'));
                  }
                }}
              />
            </TabsContent>
            {(contentTypeSupports.revisions !== false) && (
              <TabsContent value="revisions" className="pt-4">
                <ContentRevisionsTab contentId={id!} />
              </TabsContent>
            )}
            {(contentTypeSupports.comments !== false) && (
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
            <DialogTitle>{tr('Select image')}</DialogTitle>
          </DialogHeader>
          {isMediaLoading ? (
            <p className="text-sm text-muted-foreground py-8 text-center">{tr('Loading images…')}</p>
          ) : imageItems.length === 0 ? (
            <p className="text-sm text-muted-foreground py-8 text-center">
              {tr('No images found in the library.')}
            </p>
          ) : (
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
          )}
        </DialogContent>
      </Dialog>

      {/* Preview Token Modal */}
      <PreviewTokenModal
        contentId={id!}
        contentTitle={formData.title || 'New content'}
        isOpen={showPreviewModal}
        onClose={() => setShowPreviewModal(false)}
        onOpenPreview={handleOpenPreview}
      />

      {/* Blocks Editor (only when editing and content type supports blocks) */}
      {isEditing && (contentTypeSupports.blocks !== false) && (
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
      toast.success(tr('Revision restaurada'));
    },
    onError: () => toast.error(tr('Failed to restore revision')),
  });

  const revisions = data?.data ?? [];

  if (isLoading) {
    return <p className="text-sm text-muted-foreground">{tr('Loading revisions…')}</p>;
  }

  if (revisions.length === 0) {
    return <p className="text-sm text-muted-foreground">{tr('No revisions recorded for this content.')}</p>;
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
              {formatDate(revision.createdAt)} · {revision.author?.name || revision.author?.email || 'Sistema'}
              {revision.changeSummary ? ` · ${revision.changeSummary}` : ''}
            </p>
          </div>
          <Button
            variant="outline"
            size="sm"
            disabled={restoreMutation.isPending}
            onClick={() =>
              confirm({
                title: 'Restore revision',
                description: `Replace the current content with the revision from ${formatDate(revision.createdAt)}?`,
                onConfirm: () => restoreMutation.mutate(revision.id),
              })
            }
          >
            <RotateCcw className="h-4 w-4 mr-1" />
            {tr('Restaurar')}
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
      toast.success(tr('Comment approved'));
    },
    onError: () => toast.error(tr('Failed to approve comment')),
  });

  const spamMutation = useMutation({
    mutationFn: (commentId: string) => api.post(`/api/v1/comments/${commentId}/spam`),
    onSuccess: () => {
      invalidate();
      toast.success(tr('Comment marcado como spam'));
    },
    onError: () => toast.error(tr('Failed to mark como spam')),
  });

  const comments = data?.data ?? [];

  if (isLoading) {
    return <p className="text-sm text-muted-foreground">{tr('Loading comments…')}</p>;
  }

  if (comments.length === 0) {
    return <p className="text-sm text-muted-foreground">{tr('No comments on this content.')}</p>;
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
                {tr('Aprovar')}
              </Button>
            )}
            {comment.status !== 'SPAM' && (
              <Button size="sm" variant="outline" onClick={() => spamMutation.mutate(comment.id)} disabled={spamMutation.isPending}>
                <AlertTriangle className="h-4 w-4 mr-1" />
                {tr('Spam')}
              </Button>
            )}
          </div>
        </div>
      ))}
    </div>
  );
}