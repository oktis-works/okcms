import { useState } from 'react';
import { Image as ImageIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useTranslation } from '@/hooks/useTranslation';

export interface IconPickerFieldProps {
  fieldType?: string;
  fieldName: string;
  label: string;
  value: unknown;
  config: Record<string, unknown>;
  onChange: (value: unknown) => void;
  required?: boolean;
  disabled?: boolean;
}

export function IconPickerField({
  label,
  value,
  config,
  onChange,
  required,
  disabled = false,
}: IconPickerFieldProps): React.ReactElement {
  const { t } = useTranslation();
  const [newIcon, setNewIcon] = useState('');

  const returnFormat = (config.returnFormat ?? 'name') as string;
  const current = typeof value === 'string' ? value : '';

  const handleChange = (next: string) => {
    if (returnFormat === 'url') {
      onChange(next);
    } else {
      onChange(next);
    }
  };

  return (
    <div style={{ marginBottom: '1rem' }}>
      <label style={{ display: 'block', marginBottom: '0.5rem', fontWeight: 500 }}>
        {label}{required && ' <span style="color:red">*</span>'}
      </label>

      <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center', marginBottom: '0.5rem' }}>
        <Input
          type="text"
          value={current}
          onChange={(e) => handleChange(e.target.value)}
          placeholder={t('fieldGroups.placeholder')}
          disabled={disabled}
          style={{ flex: 1 }}
        />
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => {
            // Abrir seletor de ícones (placeholder - abre input direto por enquanto)
          }}
          disabled={disabled}
        >
          <ImageIcon className="h-4 w-4" />
        </Button>
      </div>

      <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center', marginBottom: '0.5rem' }}>
        <Input
          type="text"
          value={newIcon}
          onChange={(e) => setNewIcon(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && handleChange(newIcon)}
          placeholder="ex: lucide:user, fontawesome:star, material:home"
          disabled={disabled}
          style={{ flex: 1 }}
        />
        <Button
          type="button"
          onClick={() => handleChange(newIcon)}
          disabled={disabled || !newIcon.trim()}
        >
          {t('common.add')}
        </Button>
      </div>

      {current && (
        <div style={{ marginTop: '0.5rem', padding: '0.5rem', background: '#f1f5f9', borderRadius: '4px', fontSize: '0.875rem', color: '#475569' }}>
          <span style={{ fontWeight: 600, color: '#1e293b' }}>Valor atual:</span> {current}
        </div>
      )}

      <p className="text-xs text-muted-foreground">
        {t('fieldGroups.iconPickerHint')}
      </p>
    </div>
  );
}
