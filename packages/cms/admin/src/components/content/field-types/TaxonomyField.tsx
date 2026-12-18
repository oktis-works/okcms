import { useState } from 'react';
import { Tag as TagIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { useTranslation } from '@/hooks/useTranslation';
import { api } from '@/lib/api';
import { useQuery } from '@tanstack/react-query';
import { Checkbox } from '@/components/ui/checkbox';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';

export interface TaxonomyFieldProps {
  fieldType?: string;
  fieldName: string;
  label: string;
  value: unknown;
  config: Record<string, unknown>;
  onChange: (value: unknown) => void;
  required?: boolean;
  disabled?: boolean;
  placeholder?: string;
}

interface Term {
  id: string;
  name: string;
  slug: string;
}

export function TaxonomyField({
  label,
  fieldName,
  value,
  config,
  onChange,
  required,
  disabled = false,
  placeholder,
}: TaxonomyFieldProps): React.ReactElement {
  const { t } = useTranslation();
  const multiple = config.multiple === true || config.allowMultiple === true;
  const taxonomyId = String(config.taxonomy ?? '');
  const labelId = `taxonomy-field-label-${fieldName}`;

  const { data: termsData, isLoading } = useQuery<{
    data: Term[];
  }>({
    queryKey: ['taxonomy-terms-field', fieldName, taxonomyId],
    enabled: Boolean(taxonomyId),
    queryFn: async () => {
      const response = await api.get(`/api/v1/taxonomies/${taxonomyId}/terms?limit=100`);
      return response.data as { data: Term[] };
    },
  });
  const terms = termsData?.data ?? [];

  const currentIds = Array.isArray(value)
    ? value.filter((v) => typeof v === 'string' && v !== '')
    : typeof value === 'string' && value !== ''
      ? [value]
      : [];

  if (isLoading) {
    return (
      <div style={{ marginBottom: '1rem' }}>
        <Label htmlFor={labelId} style={{ marginBottom: '0.5rem', fontWeight: 500 }}>
          {label}{required && ' <span style="color:red">*</span>'}
        </Label>
        <p className="text-xs text-muted-foreground">{t('cms.common.loading')}</p>
      </div>
    );
  }

  return (
    <div style={{ marginBottom: '1rem' }}>
      <Label htmlFor={labelId} style={{ marginBottom: '0.5rem', fontWeight: 500 }}>
        {label}{required && ' <span style="color:red">*</span>'}
      </Label>

      {multiple ? (
        <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', marginBottom: '0.5rem' }}>
          {terms.length === 0 ? (
            <p className="text-xs text-muted-foreground">{t('cms.fieldGroups.noTerms')}</p>
          ) : (
            terms.map((term) => (
              <label
                key={term.id}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.25rem',
                  padding: '0.25rem 0.5rem',
                  background: '#e2e8f0',
                  borderRadius: '4px',
                  fontSize: '0.875rem',
                  cursor: 'pointer',
                }}
              >
                <Checkbox
                  id={`${labelId}-${term.id}`}
                  checked={currentIds.includes(term.id)}
                  onCheckedChange={(checked) => {
                    const next = checked
                      ? Array.from(new Set([...currentIds, term.id]))
                      : currentIds.filter((cid) => cid !== term.id);
                    onChange(next);
                  }}
                />
                <span style={{ marginLeft: '0.25rem' }}>{term.name}</span>
              </label>
            ))
          )}
        </div>
      ) : (
        <div style={{ marginBottom: '0.5rem' }}>
          <select
            id={labelId}
            disabled={disabled}
            value={currentIds[0] ?? ''}
            onChange={(event) => {
              const next = event.target.value ? [event.target.value] : [];
              onChange(next);
            }}
            className="w-full border rounded p-2 text-sm"
          >
            <option value="">{placeholder ?? t('cms.fieldGroups.value')}</option>
            {terms.map((term) => (
              <option key={term.id} value={term.id}>
                {term.name}
              </option>
            ))}
          </select>
        </div>
      )}

      <p className="text-xs text-muted-foreground">
        {multiple
          ? t('cms.fieldGroups.taxonomyMultipleHint')
          : t('cms.fieldGroups.taxonomySingleHint')}
      </p>
    </div>
  );
}
