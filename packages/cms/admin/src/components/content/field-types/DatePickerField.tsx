import { useEffect, useState } from 'react';

export interface DatePickerFieldProps {
  fieldType?: string;
  fieldName: string;
  label: string;
  value: unknown;
  config: Record<string, unknown>;
  onChange: (value: unknown) => void;
  required?: boolean;
  disabled?: boolean;
}

export function DatePickerField({ label, value, config, onChange, required, disabled }: DatePickerFieldProps): React.ReactElement {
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
        type="date"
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
      />
    </div>
  );
}
