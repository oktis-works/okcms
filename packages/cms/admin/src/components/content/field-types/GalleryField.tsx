import { useEffect, useState } from 'react';

export interface GalleryFieldProps {
  fieldType?: string;
  fieldName: string;
  label: string;
  value: unknown;
  config: Record<string, unknown>;
  onChange: (value: unknown) => void;
  required?: boolean;
  disabled?: boolean;
}

export function GalleryField({ label, value, config, onChange, required, disabled }: GalleryFieldProps): React.ReactElement {
  const [internalValue, setInternalValue] = useState<string[]>(Array.isArray(value) ? (value as string[]) : []);

  useEffect(() => {
    setInternalValue(Array.isArray(value) ? (value as string[]) : []);
  }, [value]);

  const addUrl = (url: string) => {
    if (!url || internalValue.includes(url)) return;
    const next = [...internalValue, url];
    setInternalValue(next);
    onChange(next);
  };

  const removeUrl = (urlToRemove: string) => {
    const next = internalValue.filter((u) => u !== urlToRemove);
    setInternalValue(next);
    onChange(next);
  };

  const [newUrl, setNewUrl] = useState('');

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
          placeholder="https://example.com/image.jpg"
          value={newUrl}
          onChange={(e) => setNewUrl(e.target.value)}
          disabled={disabled}
        />
        <button
          type="button"
          onClick={() => { addUrl(newUrl); setNewUrl(''); }}
          disabled={disabled}
          style={{
            padding: '0.5rem 1rem',
            border: '1px solid #ccc',
            borderRadius: '4px',
            background: '#f5f5f5',
            cursor: 'pointer',
            fontSize: '0.875rem',
          }}
        >
          Add
        </button>
      </div>
      <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', marginTop: '0.5rem' }}>
        {internalValue.map((url, idx) => (
          <div key={idx} style={{ position: 'relative', display: 'inline-block' }}>
            <img src={url} alt="" style={{ width: '80px', height: '80px', objectFit: 'cover', borderRadius: '4px', border: '1px solid #eee' }} />
            <button
              type="button"
              onClick={() => removeUrl(url)}
              disabled={disabled}
              style={{
                position: 'absolute',
                top: '-8px',
                right: '-8px',
                width: '24px',
                height: '24px',
                borderRadius: '50%',
                border: '1px solid #ccc',
                background: '#ef4444',
                color: '#fff',
                cursor: 'pointer',
                fontSize: '0.75rem',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              ×
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
