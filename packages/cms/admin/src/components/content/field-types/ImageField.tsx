import { useEffect, useState } from 'react';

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

export function ImageField({ label, value, config, onChange, required, disabled }: ImageFieldProps): React.ReactElement {
  const [internalValue, setInternalValue] = useState<string>((value as string) ?? '');

  useEffect(() => {
    setInternalValue((value as string) ?? '');
  }, [value]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setInternalValue(e.target.value);
    onChange(e.target.value);
  };

  return (
    <div style={{ marginBottom: '1rem' }}>
      <label style={{ display: 'block', marginBottom: '0.5rem', fontWeight: 500 }}>
        {label}{required && ' <span style="color:red">*</span>'}{' '}
      </label>
      <input
        type="url"
        style={{
          width: '100%',
          padding: '0.5rem',
          border: '1px solid #ccc',
          borderRadius: '4px',
          fontSize: '1rem',
        }}
        placeholder="https://example.com/image.jpg"
        value={internalValue}
        onChange={handleChange}
        disabled={disabled}
      />
      {internalValue && (
        <img
          src={internalValue}
          alt={label}
          style={{ marginTop: '0.5rem', maxWidth: '200px', borderRadius: '4px', border: '1px solid #eee' }}
        />
      )}
    </div>
  );
}
