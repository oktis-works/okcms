import { useEffect, useState } from 'react';

export interface ColorPickerFieldProps {
  fieldType?: string;
  fieldName: string;
  label: string;
  value: unknown;
  config: Record<string, unknown>;
  onChange: (value: unknown) => void;
  required?: boolean;
  disabled?: boolean;
}

export function ColorPickerField({ label, value, config, onChange, required, disabled }: ColorPickerFieldProps): React.ReactElement {
  const [internalValue, setInternalValue] = useState<string>((value as string) ?? '#000000');

  useEffect(() => {
    setInternalValue((value as string) ?? '#000000');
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
        type="color"
        style={{
          width: '40px',
          height: '40px',
          border: 'none',
          borderRadius: '4px',
          cursor: 'pointer',
        }}
        value={internalValue}
        onChange={handleChange}
        disabled={disabled}
      />
    </div>
  );
}
