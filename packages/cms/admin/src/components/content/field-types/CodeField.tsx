import { useEffect, useState } from 'react';

export interface CodeFieldProps {
  fieldType?: string;
  fieldName: string;
  label: string;
  value: unknown;
  config: Record<string, unknown>;
  onChange: (value: unknown) => void;
  required?: boolean;
  disabled?: boolean;
}

export function CodeField({ label, value, config: _config, onChange, required, disabled }: CodeFieldProps): React.ReactElement {
  const [internalValue, setInternalValue] = useState<string>((value as string) ?? '');

  useEffect(() => {
    setInternalValue((value as string) ?? '');
  }, [value]);

  const handleChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    setInternalValue(e.target.value);
    onChange(e.target.value);
  };

  return (
    <div style={{ marginBottom: '1rem' }}>
      <label style={{ display: 'block', marginBottom: '0.5rem', fontWeight: 500 }}>
        {label}{required && ' <span style="color:red">*</span>'}{' '}
      </label>
      <textarea
        style={{
          width: '100%',
          padding: '0.5rem',
          border: '1px solid #ccc',
          borderRadius: '4px',
          fontSize: '0.875rem',
          fontFamily: 'monospace',
          lineHeight: '1.5',
        }}
        value={internalValue}
        onChange={handleChange}
        disabled={disabled}
        spellCheck={false}
      />
    </div>
  );
}
