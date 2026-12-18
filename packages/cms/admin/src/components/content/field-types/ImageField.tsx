import { useState, useEffect } from 'react';
import { Image as ImageIcon, Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { MediaPicker } from '@/components/media';
import { useTranslation } from '@/hooks/useTranslation';
import { fetchMediaByIds, type MediaItem } from '@/lib/media-helper';

export interface ImageFieldProps {
  fieldType?: string;
  fieldName: string;
  label: string;
  value: unknown;
  config: Record<string, unknown>;
  onChange: (value: unknown) => void;
  required?: boolean;
  disabled?: boolean;
}

function extractImageId(value: unknown): string | null {
  if (typeof value === 'string') {
    if (value.startsWith('http://') || value.startsWith('https://') || value.startsWith('/')) {
      return null;
    }
    return value;
  }
  if (value && typeof value === 'object' && 'id' in value) {
    return String((value as { id?: string }).id ?? '');
  }
  return null;
}

function extractImageUrl(value: unknown): string | null {
  if (typeof value === 'string') return value;
  if (value && typeof value === 'object' && 'url' in value) {
    return String((value as { url?: string }).url ?? '');
  }
  return null;
}

function extractAltText(value: unknown): string | null {
  if (value && typeof value === 'object' && 'altText' in value) {
    return String((value as { altText?: string }).altText ?? '');
  }
  return null;
}

export function ImageField({
  label,
  fieldName,
  value,
  config: _config,
  onChange,
  required,
  disabled = false,
}: ImageFieldProps): React.ReactElement {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [mediaItem, setMediaItem] = useState<MediaItem | null>(null);

  const currentId = extractImageId(value);
  const currentUrl = extractImageUrl(value) ?? null;
  const currentAlt = extractAltText(value) ?? null;

  // Busca dados da mídia via API quando temos um ID (não URL)
  useEffect(() => {
    if (currentId && !currentUrl) {
      fetchMediaByIds([currentId]).then((map) => {
        const item = map.get(currentId);
        if (item) {
          setMediaItem(item);
          setPreviewUrl(item.url);
        }
      });
    } else {
      setMediaItem(null);
      setPreviewUrl(currentUrl);
    }
  }, [currentId, currentUrl]);

  const handleSelect = (next: string | string[]) => {
    const id = Array.isArray(next) ? next[0] : next;
    onChange(id ?? '');
  };

  const labelId = `image-field-label-${fieldName}`;

  return (
    <div style={{ marginBottom: '1rem' }}>
      <Label htmlFor={labelId} style={{ marginBottom: '0.5rem', fontWeight: 500 }}>
        {label}{required && ' <span style="color:red">*</span>'}
      </Label>

      <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center', marginBottom: '0.5rem' }}>
        {currentId || currentUrl ? (
          <Button
            id={labelId}
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setOpen(true)}
            disabled={disabled}
          >
            <ImageIcon className="h-4 w-4 mr-2" />
            Alterar imagem
          </Button>
        ) : (
          <Button
            id={labelId}
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setOpen(true)}
            disabled={disabled}
          >
            <Plus className="h-4 w-4 mr-2" />
            Selecionar imagem
          </Button>
        )}
        {currentUrl && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => {
              onChange('');
              setPreviewUrl(null);
            }}
            disabled={disabled}
          >
            Remover
          </Button>
        )}
      </div>

      {previewUrl && (
        <img
          src={previewUrl}
          alt={(mediaItem?.altText ?? currentAlt) ?? label}
          style={{ maxWidth: '200px', borderRadius: '4px', border: '1px solid #eee', marginBottom: '0.5rem' }}
        />
      )}

      <MediaPicker
        open={open}
        onOpenChange={setOpen}
        value={currentId ?? ''}
        onChange={handleSelect}
        multiple={false}
        accept="image/*"
        label={t('media.selectImage')}
        disabled={disabled}
      />
    </div>
  );
}
