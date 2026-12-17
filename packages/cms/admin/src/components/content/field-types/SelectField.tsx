import { useEffect, useState } from 'react';

export interface SelectFieldProps {
  fieldType?: string;
  fieldName: string;
  label: string;
  value: unknown;
  config: Record<string, unknown>;
  onChange: (value: unknown) => void;
  required?: boolean;
  disabled?: boolean;
}

export function SelectField({ label, value, config, onChange, required, disabled }: SelectFieldProps): React.ReactElement {
  const choices: Array<{ value: string; label: string }> = Array.isArray(config.choices) ? config.choices : [];
  const [internalValue, setInternalValue] = useState<string>((value as string) ?? '');

  useEffect(() => {
    setInternalValue((value as string) ?? '');
  }, [value]);

  const handleChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    setInternalValue(e.target.value);
    onChange(e.target.value);
  };

  return (
    <div style={{ marginBottom: '1rem' }}>
      <label style={{ display: 'block', marginBottom: '0.5rem', fontWeight: 500 }}>
        {label}{required && ' <span style="color:red">*</span>'}{' '}
      </label>
      <select
        style={{
          width: '100%',
          padding: '0.5rem',
          border: '1px solid #ccc',
          borderRadius: '4px',
          fontSize: '1rem',
        }}
        value={internalValue}
        onChange={handleChange}
        disabled={disabled}
      >
        <option value="">Select</option>
        {choices.map((c) => (
          <option key={c.value} value={c.value}>
            {c.label}
          </option>
        ))}
      </select>
    </div>
  );
}
