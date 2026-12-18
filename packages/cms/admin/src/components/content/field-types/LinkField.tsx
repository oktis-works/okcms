import { useEffect, useState } from 'react';

export interface LinkFieldProps {
  fieldType?: string;
  fieldName: string;
  label: string;
  value: unknown;
  config: Record<string, unknown>;
  onChange: (value: unknown) => void;
  required?: boolean;
  disabled?: boolean;
}

export function LinkField({ label, value, config, onChange, required, disabled }: LinkFieldProps): React.ReactElement {
  const linkValue = (value as Record<string, unknown>) || {};
  const [url, setUrl] = useState<string>(String(linkValue.url ?? ''));
  const [title, setTitle] = useState<string>(String(linkValue.title ?? ''));

  useEffect(() => {
    const lv = (value as Record<string, unknown>) || {};
    setUrl(String(lv.url ?? ''));
    setTitle(String(lv.title ?? ''));
  }, [value]);

  const handleChange = () => {
    onChange({ url, title });
  };

  return (
    <div style={{ marginBottom: '1rem' }}>
      <label style={{ display: 'block', marginBottom: '0.5rem', fontWeight: 500 }}>
        {label}{required && ' <span style="color:red">*</span>'}{' '}
      </label>
      <div style={{ display: 'flex', gap: '0.5rem' }}>
        <input
          type="url"
          style={{
            flex: 1,
            padding: '0.5rem',
            border: '1px solid #ccc',
            borderRadius: '4px',
            fontSize: '1rem',
          }}
          placeholder="https://example.com"
          value={url}
          onChange={(e) => { setUrl(e.target.value); handleChange(); }}
          disabled={disabled}
        />
        <input
          type="text"
          style={{
            width: '140px',
            padding: '0.5rem',
            border: '1px solid #ccc',
            borderRadius: '4px',
            fontSize: '1rem',
          }}
          placeholder="Text"
          value={title}
          onChange={(e) => { setTitle(e.target.value); handleChange(); }}
          disabled={disabled}
        />
      </div>
    </div>
  );
}
