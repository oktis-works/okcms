import { useState, useEffect } from 'react';
import { Image as ImageIcon, Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { MediaPicker } from '@/components/media';
import { useTranslation } from '@/hooks/useTranslation';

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
    // Raw URL: no media ID to select, but keep as-is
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
  value,
  config,
  onChange,
  required,
  disabled = false,
}: ImageFieldProps): React.ReactElement {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);

  const currentId = extractImageId(value);
  const currentUrl = extractImageUrl(value) ?? null;
  const currentAlt = extractAltText(value) ?? null;

  useEffect(() => {
    setPreviewUrl(currentUrl);
  }, [currentUrl]);

  const handleSelect = (next: string | string[]) => {
    const id = Array.isArray(next) ? next[0] : next;
    onChange(id ?? '');
  };

  return (
    <div style={{ marginBottom: '1rem' }}>
      <label style={{ display: 'block', marginBottom: '0.5rem', fontWeight: 500 }}>
        {label}{required && ' <span style="color:red">*</span>'}
      </label>

      <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center', marginBottom: '0.5rem' }}>
        {currentId || currentUrl ? (
          <Button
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
          alt={currentAlt ?? label}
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
