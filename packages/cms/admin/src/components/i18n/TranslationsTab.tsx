'use client';

import { useEffect, useState } from 'react';
import { CheckCircle, Circle, Copy, Edit, Globe, Flag } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

import { cn } from '@/lib/utils';
import { useTranslations, SUPPORTED_LOCALES } from '@/hooks/useTranslations';
import { useTranslation } from '@/hooks/useTranslation';
import { useToast } from '@/hooks/useToast';
import { api } from '@/lib/api';

interface TranslationsTabProps {
  contentId: string;
  currentLocale: string;
  onNavigateToTranslation?: (locale: string) => void;
}

export function TranslationsTab({
  contentId,
  currentLocale,
  onNavigateToTranslation,
}: TranslationsTabProps) {
  const { t } = useTranslation();
  const { toast } = useToast();
  const { translations, createTranslation, isCreating } = useTranslations(contentId);
  const [copyContent, setCopyContent] = useState(true);
  const [syncNonTranslatable, setSyncNonTranslatable] = useState(true);
  const [fieldLocale, setFieldLocale] = useState('');
  const [fieldValues, setFieldValues] = useState({ title: '', excerpt: '', body: '{}', seo: '{}', meta: '{}' });
  const [isLoadingFields, setIsLoadingFields] = useState(false);
  const [isSavingField, setIsSavingField] = useState(false);

  const handleCreateTranslation = (locale: string) => {
    createTranslation({ contentId, locale, copyContent, syncNonTranslatable }, {
      onSuccess: () => {
        if (onNavigateToTranslation) {
          // Small delay to let the backend create the translation
          setTimeout(() => onNavigateToTranslation(locale), 500);
        }
      },
    });
  };

  interface TranslationStatus {
    locale: string;
    exists: boolean;
    content: Record<string, unknown> | null;
  }

  const getStatusIcon = (locale: TranslationStatus) => {
    if (locale.locale === currentLocale) {
      return <CheckCircle className="h-5 w-5 text-green-600" />;
    }
    if (locale.exists) {
      return <CheckCircle className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />;
    }
    return <Circle className="h-5 w-5 text-gray-300 dark:text-gray-600" />;
  };

  const getStatusBadge = (locale: TranslationStatus) => {
    if (locale.locale === currentLocale) {
      return <Badge className="bg-green-100 text-green-800">{t('cms.translations.original')}</Badge>;
    }
    if (locale.exists) {
      return <Badge className="bg-emerald-100 text-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-400">{t('cms.translations.translated')}</Badge>;
    }
    return <Badge variant="outline" className="text-muted-foreground">{t('cms.translations.untranslated')}</Badge>;
  };

  const activeLocales = SUPPORTED_LOCALES.filter(l => translations.some(t => t.locale === l.code) || l.code === currentLocale);
  const translationLocales = translations.filter(item => item.locale !== currentLocale && item.exists);

  useEffect(() => {
    if (!fieldLocale) return;
    let mounted = true;
    setIsLoadingFields(true);
    void api.get(`/api/v1/i18n/content/${contentId}/translations/${fieldLocale}/fields`)
      .then((response) => {
        if (!mounted) return;
        const fields = response.data?.data?.fields ?? {};
        setFieldValues({
          title: fields.title || '',
          excerpt: fields.excerpt || '',
          body: JSON.stringify(fields.body || {}, null, 2),
          seo: JSON.stringify(fields.seo || {}, null, 2),
          meta: JSON.stringify(fields.meta || {}, null, 2),
        });
      })
      .catch(() => {
        if (mounted) toast.error(t('cms.common.error'));
      })
      .finally(() => {
        if (mounted) setIsLoadingFields(false);
      });
    return () => { mounted = false; };
  }, [contentId, fieldLocale, t, toast]);

  const saveField = async (field: 'title' | 'excerpt' | 'body' | 'seo' | 'meta', value: unknown) => {
    if (!fieldLocale) return;
    setIsSavingField(true);
    try {
      await api.put(`/api/v1/i18n/content/${contentId}/translations/${fieldLocale}/fields`, { field, value });
      toast.success(t('cms.settings.saved'));
    } catch {
      toast.error(t('cms.common.error'));
    } finally {
      setIsSavingField(false);
    }
  };

  const saveJsonField = (field: 'body' | 'seo' | 'meta', value: string) => {
    try {
      void saveField(field, JSON.parse(value));
    } catch {
      toast.error(t('cms.common.invalidJson'));
    }
  };

  return (
    <Card className="w-full">
      <CardHeader className="pb-2">
        <CardTitle className="flex items-center gap-2">
          <Globe className="h-5 w-5" />
          {t('cms.content.translations')}
        </CardTitle>
      </CardHeader>
      <CardContent>
        <div className="space-y-4">
          {/* Current locale indicator */}
          <div className="flex items-center gap-2 p-3 bg-muted/50 rounded-lg">
            <Flag className="h-5 w-5" />
            <span className="font-medium">{t('cms.translations.currentLanguage')}</span>
            <Badge className="bg-primary text-primary-foreground">
              {SUPPORTED_LOCALES.find(l => l.code === currentLocale)?.nativeName || currentLocale}
            </Badge>
            <span className="text-sm text-muted-foreground">({currentLocale})</span>
          </div>

          {/* Options */}
          <div className="flex flex-wrap gap-4 p-3 border rounded-lg">
            <label className="flex items-center gap-2 text-sm">
              <Checkbox
                checked={copyContent}
                onCheckedChange={(checked) => setCopyContent(checked === true)}
              />
              <span>{t('cms.translations.copyFromOriginal')}</span>
            </label>
            <label className="flex items-center gap-2 text-sm">
              <Checkbox
                checked={syncNonTranslatable}
                onCheckedChange={(checked) => setSyncNonTranslatable(checked === true)}
              />
              <span>Sync non-translatable fields (image, technical SEO)</span>
            </label>
          </div>

          {translationLocales.length > 0 && (
            <div className="space-y-4 rounded-lg border p-4">
              <div>
                <h3 className="font-medium">{t('cms.content.translations')}</h3>
                <p className="text-sm text-muted-foreground">{t('cms.translations.edit')}</p>
              </div>
              <Select value={fieldLocale} onValueChange={setFieldLocale}>
                <SelectTrigger>
                  <SelectValue placeholder={t('cms.translations.language')} />
                </SelectTrigger>
                <SelectContent>
                  {translationLocales.map((translation) => (
                    <SelectItem key={translation.locale} value={translation.locale}>
                      {translation.locale}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {fieldLocale && !isLoadingFields && (
                <div className="space-y-3">
                  <div className="space-y-2">
                    <label htmlFor="translation-field-title" className="text-sm font-medium">{t('cms.common.title')}</label>
                    <Input
                      id="translation-field-title"
                      value={fieldValues.title}
                      onChange={(event) => setFieldValues((current) => ({ ...current, title: event.target.value }))}
                      onBlur={() => void saveField('title', fieldValues.title)}
                      disabled={isSavingField}
                    />
                  </div>
                  <div className="space-y-2">
                    <label htmlFor="translation-field-excerpt" className="text-sm font-medium">{t('cms.content.excerpt')}</label>
                    <Textarea
                      id="translation-field-excerpt"
                      value={fieldValues.excerpt}
                      onChange={(event) => setFieldValues((current) => ({ ...current, excerpt: event.target.value }))}
                      onBlur={() => void saveField('excerpt', fieldValues.excerpt)}
                      disabled={isSavingField}
                    />
                  </div>
                  {(['body', 'seo', 'meta'] as const).map((field) => (
                    <div key={field} className="space-y-2">
                      <label htmlFor={`translation-field-${field}`} className="text-sm font-medium">{t(`content.${field}`)}</label>
                      <Textarea
                        id={`translation-field-${field}`}
                        value={fieldValues[field]}
                        onChange={(event) => setFieldValues((current) => ({ ...current, [field]: event.target.value }))}
                        onBlur={() => saveJsonField(field, fieldValues[field])}
                        disabled={isSavingField}
                        className="font-mono text-xs"
                        rows={field === 'body' ? 8 : 4}
                      />
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Translations list */}
          <div className="space-y-2">
            {activeLocales.map(locale => {
              const translation = translations.find(t => t.locale === locale.code);
              const isCurrent = locale.code === currentLocale;
              const exists = translation?.exists || isCurrent;

              return (
                <div
                  key={locale.code}
                  className={cn(
                    'flex items-center justify-between p-3 border rounded-lg transition-colors',
                    isCurrent ? 'bg-primary/5 border-primary/20' : 'hover:bg-muted/30'
                  )}
                >
                  <div className="flex items-center gap-3">
                    {getStatusIcon(translation || { locale: locale.code, exists: isCurrent, content: null })}
                    <div className="flex items-center gap-2">
                      <span className="text-2xl">{locale.flag}</span>
                      <div>
                        <p className="font-medium">{locale.nativeName}</p>
                        <p className="text-xs text-muted-foreground">{locale.name} ({locale.code})</p>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    {getStatusBadge(translation || { locale: locale.code, exists: isCurrent, content: null })}

                    {isCurrent ? (
                      <Badge variant="secondary" className="text-xs">{t('cms.translations.editing')}</Badge>
                    ) : exists ? (
                      <div className="flex items-center gap-1">
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => onNavigateToTranslation?.(locale.code)}
                          title={t('cms.translations.edit')}
                        >
                          <Edit className="h-4 w-4" />
                        </Button>
                        {translation?.content && (
                          <Badge variant="outline" className="text-xs capitalize">
                            {translation.content.status.toLowerCase()}
                          </Badge>
                        )}
                      </div>
                    ) : (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => handleCreateTranslation(locale.code)}
                        disabled={isCreating}
                        className="gap-1"
                      >
                        <Copy className="h-4 w-4" />
                        {t('cms.translations.create')}
                      </Button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {/* All locales option */}
          {translations.length < SUPPORTED_LOCALES.length && (
            <div className="pt-2 border-t">
              <p className="text-sm text-muted-foreground mb-2">
                Showing {activeLocales.length} de {SUPPORTED_LOCALES.length} available languages.
              </p>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  // Could expand to show all locales
                }}
              >
                <Globe className="h-4 w-4 mr-1" />
                Ver todos os {SUPPORTED_LOCALES.length} idiomas
              </Button>
            </div>
          )}

          {/* Help text */}
          <div className="p-3 bg-muted/50 rounded-lg text-sm text-muted-foreground">
            <p className="font-medium mb-1">{t('cms.translations.howItWorks')}</p>
            <ul className="list-disc list-inside space-y-1">
              <li>The original language ({currentLocale}) is the source of truth</li>
              <li>{t('cms.translations.autoCopy')}</li>
              <li>Non-translatable fields (featured image, slug, technical SEO) can be synced</li>
              <li>Each translation has its own lifecycle (draft, published, etc.)</li>
              <li>{t('cms.translations.urlsIncludeLocale')} <code>{'/{locale}/{slug}'}</code></li>
            </ul>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
