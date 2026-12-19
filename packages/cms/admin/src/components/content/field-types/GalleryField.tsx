import { useState, useEffect } from 'react';
import { Plus, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { MediaPicker } from '@/components/media';
import { useTranslation } from '@/hooks/useTranslation';
import { fetchMediaByIds, type MediaItem } from '@/lib/media-helper';

export interface GalleryFieldProps {
  fieldType?: string;
  fieldName: string;
  label: string;
  value: unknown;
  config: Record<string, unknown>;
  onChange: (value: unknown) => void;
  required?: boolean;
  disabled?: boolean;
}

function extractGalleryIds(value: unknown): string[] {
  if (Array.isArray(value)) {
    return value.map((item) => {
      if (typeof item === 'string') return item;
      if (item && typeof item === 'object') {
        if ('id' in item) return String((item as { id?: string }).id ?? '');
        if ('url' in item) return String((item as { url?: string }).url ?? '');
      }
      return '';
    }).filter(Boolean);
  }
  return [];
}

function extractGalleryUrls(value: unknown): Array<{ url: string; altText: string | null }> {
  if (Array.isArray(value)) {
    return value.map((item) => {
      if (typeof item === 'string') return { url: item, altText: null };
      if (item && typeof item === 'object') {
        return {
          url: String((item as { url?: string }).url ?? ''),
          altText: (item as { altText?: string }).altText ?? null,
        };
      }
      return { url: '', altText: null };
    }).filter((i) => i.url);
  }
  return [];
}

export function GalleryField({
  label,
  fieldName,
  value,
  config: _config,
  onChange,
  required,
  disabled = false,
}: GalleryFieldProps): React.ReactElement {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const [mediaMap, setMediaMap] = useState<Map<string, MediaItem>>(new Map());

  const currentIds = extractGalleryIds(value);
  const currentItems = extractGalleryUrls(value);

  useEffect(() => {
    const idsToFetch = currentIds.filter((id) => {
      const alreadyHasUrl = currentItems.some((item) => item.url === id);
      return !alreadyHasUrl;
    });
    if (idsToFetch.length > 0) {
      fetchMediaByIds(idsToFetch).then((map) => setMediaMap(map));
    }
  }, [currentIds, currentItems]);

  const handleSelect = (next: string | string[]) => {
    const ids = Array.isArray(next) ? next : [next];
    onChange(ids.filter(Boolean));
  };

  const removeItem = (index: number) => {
    const next = [...currentIds];
    next.splice(index, 1);
    onChange(next);
  };

  const labelId = `gallery-field-label-${fieldName}`;

  return (
    <div style={{ marginBottom: '1rem' }}>
      <Label htmlFor={labelId} style={{ marginBottom: '0.5rem', fontWeight: 500 }}>
        {label}{required && ' <span style="color:red">*</span>'}
      </Label>

      <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center', marginBottom: '0.5rem' }}>
        <Button
          id={labelId}
          type="button"
          variant="outline"
          size="sm"
          onClick={() => setOpen(true)}
          disabled={disabled}
        >
          <Plus className="h-4 w-4 mr-2" />
          Adicionar imagem
        </Button>
      </div>

      <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', marginBottom: '0.5rem' }}>
        {currentItems.map((item, idx) => {
          const mediaItem = mediaMap.get(item.url) ?? undefined;
          return (
            <div
              key={idx}
              style={{ position: 'relative', display: 'inline-block' }}
            >
              <img
                src={item.url}
                alt={(mediaItem?.altText ?? item.altText) ?? ''}
                style={{ width: '80px', height: '80px', objectFit: 'cover', borderRadius: '4px', border: '1px solid #eee' }}
              />
              <button
                type="button"
                onClick={() => removeItem(idx)}
                disabled={disabled}
                aria-label="Remove"
                style={{
                  position: 'absolute',
                  top: '-8px',
                  right: '-8px',
                  width: '24px',
                  height: '24px',
                  borderRadius: '50%',
                  border: '1px solid #ccc',
                  background: '#ef4444',
                  color: '#fff',
                  cursor: 'pointer',
                  fontSize: '0.75rem',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <X className="h-3 w-3" />
              </button>
            </div>
          );
        })}
      </div>

      <MediaPicker
        open={open}
        onOpenChange={setOpen}
        value={currentIds}
        onChange={handleSelect}
        multiple={true}
        accept="image/*"
        label={t('cms.media.selectMultipleImages')}
        disabled={disabled}
      />
    </div>
  );
}
