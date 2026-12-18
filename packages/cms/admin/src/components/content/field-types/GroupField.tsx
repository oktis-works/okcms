import { useEffect, useState } from 'react';

export interface GroupFieldProps {
  fieldType?: string;
  fieldName: string;
  label: string;
  value: unknown;
  config: Record<string, unknown>;
  onChange: (value: unknown) => void;
  required?: boolean;
  disabled?: boolean;
}

export function GroupField({ label, value, config, onChange, required, disabled }: GroupFieldProps): React.ReactElement {
  const subfields: Array<{ fieldName: string; type: string; label: string }> = Array.isArray(config.subfields) ? config.subfields : [];
  const [groupValue, setGroupValue] = useState<Record<string, unknown>>((value as Record<string, unknown>) || {});

  useEffect(() => {
    setGroupValue((value as Record<string, unknown>) || {});
  }, [value]);

  const handleChange = (fieldName: string, val: string) => {
    setGroupValue((prev) => ({ ...prev, [fieldName]: val }));
    onChange({ ...groupValue, [fieldName]: val });
  };

  return (
    <div style={{ marginBottom: '1rem' }}>
      <label style={{ fontWeight: 500, margin: 0 }}>
        {label}{required && ' <span style="color:red">*</span>'}{' '}
      </label>
      <div style={{ border: '1px solid #ccc', borderRadius: '4px', padding: '0.75rem', background: '#fafafa' }}>
        {subfields.map((sf) => (
          <div key={sf.fieldName} style={{ marginBottom: '0.75rem' }}>
            <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 500, color: '#666' }}>{sf.label}</label>
            <input
              type="text"
              style={{
                width: '100%',
                padding: '0.375rem',
                border: '1px solid #ccc',
                borderRadius: '3px',
                fontSize: '0.875rem',
              }}
              value={String(groupValue[sf.fieldName] ?? '')}
              onChange={(e) => handleChange(sf.fieldName, e.target.value)}
              disabled={disabled}
            />
          </div>
        ))}
      </div>
    </div>
  );
}
