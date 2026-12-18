import { useState, useEffect } from 'react';
import { File as FileIcon, Plus, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { MediaPicker } from '@/components/media';
import { useTranslation } from '@/hooks/useTranslation';
import { fetchMediaByIds, type MediaItem } from '@/lib/media-helper';

export interface FileFieldProps {
  fieldType?: string;
  fieldName: string;
  label: string;
  value: unknown;
  config: Record<string, unknown>;
  onChange: (value: unknown) => void;
  required?: boolean;
  disabled?: boolean;
}

function extractFileIds(value: unknown): string[] {
  if (Array.isArray(value)) {
    return value.map((item) => {
      if (typeof item === 'string') return item;
      if (item && typeof item === 'object' && 'id' in item) {
        return String((item as { id?: string }).id ?? '');
      }
      return '';
    }).filter(Boolean);
  }
  return [];
}

function extractFileUrls(value: unknown): Array<{ id: string; url: string; originalFilename: string; mimeType: string }> {
  if (Array.isArray(value)) {
    return value.map((item) => {
      if (typeof item === 'string') return { id: item, url: item, originalFilename: item.split('/').pop() ?? item, mimeType: '' };
      if (item && typeof item === 'object') {
        return {
          id: String((item as { id?: string }).id ?? ''),
          url: String((item as { url?: string }).url ?? ''),
          originalFilename: (item as { originalFilename?: string }).originalFilename ?? '',
          mimeType: (item as { mimeType?: string }).mimeType ?? '',
        };
      }
      return { id: '', url: '', originalFilename: '', mimeType: '' };
    }).filter((i) => i.id || i.url);
  }
  return [];
}

export function FileField({
  label,
  fieldName,
  value,
  config: _config,
  onChange,
  required,
  disabled = false,
}: FileFieldProps): React.ReactElement {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const [mediaMap, setMediaMap] = useState<Map<string, MediaItem>>(new Map());

  const currentIds = extractFileIds(value);
  const currentItems = extractFileUrls(value);

  // Busca dados da mídia via API para IDs que não têm nome de arquivo resolvido
  useEffect(() => {
    const idsToFetch = currentIds.filter((id) => {
      const alreadyHasName = currentItems.some((item) => item.id === id && item.originalFilename && item.originalFilename !== id);
      return !alreadyHasName;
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

  const labelId = `file-field-label-${fieldName}`;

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
          Adicionar arquivo
        </Button>
      </div>

      <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', marginBottom: '0.5rem' }}>
        {currentItems.map((item, idx) => {
          const mediaItem = mediaMap.get(item.id) ?? undefined;
          return (
            <div
              key={item.id || idx}
              style={{ position: 'relative', display: 'inline-flex', alignItems: 'center', gap: '0.5rem', padding: '0.5rem', border: '1px solid #eee', borderRadius: '4px', background: '#f9f9f9' }}
            >
              <FileIcon className="h-4 w-4 text-muted-foreground" />
              <span style={{ fontSize: '0.875rem', maxWidth: '150px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {(mediaItem?.originalFilename ?? item.originalFilename) || item.url}
              </span>
              <button
                type="button"
                onClick={() => removeItem(idx)}
                disabled={disabled}
                style={{
                  width: '20px',
                  height: '20px',
                  borderRadius: '50%',
                  border: '1px solid #ccc',
                  background: '#ef4444',
                  color: '#fff',
                  cursor: 'pointer',
                  fontSize: '0.7rem',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0,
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
        label={t('media.selectMultipleFiles')}
        disabled={disabled}
      />
    </div>
  );
}
