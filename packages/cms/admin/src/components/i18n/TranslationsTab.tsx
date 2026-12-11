'use client';

import { useState } from 'react';
import { CheckCircle, Circle, Loader2, Copy, Edit, Trash2, Globe, ArrowRight, Flag } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { cn } from '@/lib/utils';
import { useTranslations, TranslationLocale, SUPPORTED_LOCALES } from '@/hooks/useTranslations';

interface TranslationsTabProps {
  contentId: string;
  currentLocale: string;
  currentTitle: string;
  currentBody: Record<string, unknown>;
  currentSeo: Record<string, unknown>;
  currentFeaturedImageId: string | null;
  onNavigateToTranslation?: (locale: string) => void;
}

export function TranslationsTab({
  contentId,
  currentLocale,
  currentTitle,
  currentBody,
  currentSeo,
  currentFeaturedImageId,
  onNavigateToTranslation,
}: TranslationsTabProps) {
  const { translations, createTranslation, isCreating, refetch } = useTranslations(contentId);
  const [copyContent, setCopyContent] = useState(true);
  const [syncNonTranslatable, setSyncNonTranslatable] = useState(true);

  const baseTranslation = translations.find(t => t.locale === currentLocale);

  const handleCreateTranslation = (locale: string) => {
    createTranslation({ contentId, locale, copyContent }, {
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
      return <CheckCircle className="h-5 w-5 text-blue-600" />;
    }
    return <Circle className="h-5 w-5 text-gray-300 dark:text-gray-600" />;
  };

  const getStatusLabel = (locale: TranslationStatus) => {
    if (locale.locale === currentLocale) return 'Original';
    if (locale.exists) return 'Traduzido';
    return 'Não traduzido';
  };

  const getStatusBadge = (locale: TranslationStatus) => {
    if (locale.locale === currentLocale) {
      return <Badge className="bg-green-100 text-green-800">Original</Badge>;
    }
    if (locale.exists) {
      return <Badge className="bg-blue-100 text-blue-800">Traduzido</Badge>;
    }
    return <Badge variant="outline" className="text-muted-foreground">Não traduzido</Badge>;
  };

  const activeLocales = SUPPORTED_LOCALES.filter(l => translations.some(t => t.locale === l.code) || l.code === currentLocale);

  return (
    <Card className="w-full">
      <CardHeader className="pb-2">
        <CardTitle className="flex items-center gap-2">
          <Globe className="h-5 w-5" />
          Traduções
        </CardTitle>
      </CardHeader>
      <CardContent>
        <div className="space-y-4">
          {/* Current locale indicator */}
          <div className="flex items-center gap-2 p-3 bg-muted/50 rounded-lg">
            <Flag className="h-5 w-5" />
            <span className="font-medium">Idioma atual:</span>
            <Badge className="bg-primary text-primary-foreground">
              {SUPPORTED_LOCALES.find(l => l.code === currentLocale)?.nativeName || currentLocale}
            </Badge>
            <span className="text-sm text-muted-foreground">({currentLocale})</span>
          </div>

          {/* Options */}
          <div className="flex flex-wrap gap-4 p-3 border rounded-lg">
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={copyContent}
                onChange={e => setCopyContent(e.target.checked)}
                className="rounded border-input"
              />
              <span>Copiar conteúdo do idioma original</span>
            </label>
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={syncNonTranslatable}
                onChange={e => setSyncNonTranslatable(e.target.checked)}
                className="rounded border-input"
              />
              <span>Sincronizar campos não traduzíveis (imagem, SEO técnico)</span>
            </label>
          </div>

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
                      <Badge variant="secondary" className="text-xs">Editando</Badge>
                    ) : exists ? (
                      <div className="flex items-center gap-1">
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => onNavigateToTranslation?.(locale.code)}
                          title="Editar tradução"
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
                        Criar tradução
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
                Mostrando {activeLocales.length} de {SUPPORTED_LOCALES.length} idiomas disponíveis.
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
            <p className="font-medium mb-1">Como funciona:</p>
            <ul className="list-disc list-inside space-y-1">
              <li>O idioma original ({currentLocale}) é a fonte de verdade</li>
              <li>Ao criar uma tradução, o conteúdo é copiado automaticamente</li>
              <li>Campos não traduzíveis (imagem destacada, slug, SEO técnico) podem ser sincronizados</li>
              <li>Cada tradução tem seu próprio ciclo de vida (rascunho, publicado, etc.)</li>
              <li>As URLs incluem o código do idioma: <code>{'/{locale}/{slug}'}</code></li>
            </ul>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}