import { useState } from 'react';
import { Tag as TagIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useTranslation } from '@/hooks/useTranslation';

export interface TaxonomyFieldProps {
  fieldType?: string;
  fieldName: string;
  label: string;
  value: unknown;
  config: Record<string, unknown>;
  onChange: (value: unknown) => void;
  required?: boolean;
  disabled?: boolean;
}

function extractTaxonomyIds(value: unknown): string[] {
  if (Array.isArray(value)) {
    return value.filter((v) => typeof v === 'string' && v !== '').map(String);
  }
  if (typeof value === 'string' && value !== '') {
    return [value];
  }
  return [];
}

export function TaxonomyField({
  label,
  fieldName,
  value,
  config: _config,
  onChange,
  required,
  disabled = false,
}: TaxonomyFieldProps): React.ReactElement {
  const { t } = useTranslation();
  const [newTerm, setNewTerm] = useState('');

  const multiple = _config.multiple === true || _config.allowMultiple === true;
  const currentIds = extractTaxonomyIds(value);
  const labelId = `taxonomy-field-label-${fieldName}`;

  const handleAdd = () => {
    const trimmed = newTerm.trim();
    if (!trimmed) return;
    if (multiple) {
      onChange([...currentIds, trimmed]);
    } else {
      onChange(trimmed);
    }
    setNewTerm('');
  };

  const handleRemove = (index: number) => {
    const next = [...currentIds];
    next.splice(index, 1);
    onChange(next);
  };

  return (
    <div style={{ marginBottom: '1rem' }}>
      <Label htmlFor={labelId} style={{ marginBottom: '0.5rem', fontWeight: 500 }}>
        {label}{required && ' <span style="color:red">*</span>'}
      </Label>

      <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center', marginBottom: '0.5rem' }}>
        <Input
          id={labelId}
          type="text"
          value={newTerm}
          onChange={(e) => setNewTerm(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && handleAdd()}
          placeholder={t('fieldGroups.value')}
          disabled={disabled}
          style={{ flex: 1 }}
        />
        <Button
          type="button"
          onClick={handleAdd}
          disabled={disabled || !newTerm.trim()}
        >
          <TagIcon className="h-4 w-4 mr-2" />
          {t('common.add')}
        </Button>
      </div>

      <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', marginBottom: '0.5rem' }}>
        {currentIds.map((id, idx) => (
          <span
            key={idx}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.25rem',
              padding: '0.25rem 0.5rem',
              background: '#e2e8f0',
              borderRadius: '4px',
              fontSize: '0.875rem',
            }}
          >
            <TagIcon className="h-3 w-3 text-muted-foreground" />
            {id}
            <button
              type="button"
              onClick={() => handleRemove(idx)}
              disabled={disabled}
              style={{
                marginLeft: '0.25rem',
                background: '#ef4444',
                color: '#fff',
                border: 'none',
                borderRadius: '4px',
                width: '18px',
                height: '18px',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: '0.7rem',
                lineHeight: 1,
              }}
            >
              ×
            </button>
          </span>
        ))}
        {currentIds.length === 0 && (
          <p className="text-xs text-muted-foreground">{t('fieldGroups.noTerms')}</p>
        )}
      </div>

      <p className="text-xs text-muted-foreground">
        {multiple
          ? t('fieldGroups.taxonomyMultipleHint')
          : t('fieldGroups.taxonomySingleHint')}
      </p>
    </div>
  );
}
