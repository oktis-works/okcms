import { useEffect, useState } from 'react';

export interface RepeaterFieldProps {
  fieldType?: string;
  fieldName: string;
  label: string;
  value: unknown;
  config: Record<string, unknown>;
  onChange: (value: unknown) => void;
  required?: boolean;
  disabled?: boolean;
}

export function RepeaterField({ label, value, config, onChange, required, disabled }: RepeaterFieldProps): React.ReactElement {
  const subfields: Array<{ fieldName: string; type: string; label: string }> = Array.isArray(config.subfields) ? config.subfields : [];
  const minRows = Number(config.minRows ?? config.minimumRows ?? 0);
  const maxRows = Number(config.maxRows ?? config.maximumRows ?? 100);
  const [rows, setRows] = useState<Record<string, unknown>[]>(Array.isArray(value) ? (value as Record<string, unknown>[]) : []);

  useEffect(() => {
    setRows(Array.isArray(value) ? (value as Record<string, unknown>[]) : []);
  }, [value]);

  const addRow = () => {
    if (rows.length >= maxRows) return;
    const newRow: Record<string, unknown> = {};
    subfields.forEach((sf) => { newRow[sf.fieldName] = ''; });
    const next = [...rows, newRow];
    setRows(next);
    onChange(next);
  };

  const removeRow = (index: number) => {
    const next = rows.filter((_, i) => i !== index);
    setRows(next);
    onChange(next);
  };

  const updateCell = (rowIndex: number, fieldName: string, val: string) => {
    const next = rows.map((row, i) => (i === rowIndex ? { ...row, [fieldName]: val } : row));
    setRows(next);
    onChange(next);
  };

  return (
    <div style={{ marginBottom: '1rem' }}>
      <label style={{ display: 'block', marginBottom: '0.5rem', fontWeight: 500 }}>
        {label}{required && ' <span style="color:red">*</span>'}{' '}
      </label>
      <div style={{ border: '1px solid #ccc', borderRadius: '4px', padding: '0.5rem' }}>
        {rows.map((row, rowIndex) => (
          <div key={rowIndex} style={{ border: '1px solid #eee', borderRadius: '4px', padding: '0.5rem', marginBottom: '0.5rem', background: '#fafafa' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem' }}>
              <span style={{ fontSize: '0.875rem', fontWeight: 500 }}>Row {rowIndex + 1}</span>
              <div style={{ display: 'flex', gap: '0.25rem' }}>
                {!disabled && rows.length > minRows && (
                  <button type="button" onClick={() => removeRow(rowIndex)} style={{ padding: '0.125rem 0.5rem', fontSize: '0.75rem', color: '#ef4444', background: 'transparent', border: '1px solid #ef4444', borderRadius: '3px', cursor: 'pointer' }}>
                    Remove
                  </button>
                )}
                {!disabled && rows.length < maxRows && (
                  <button type="button" onClick={() => { const r = [...rows]; r.splice(rowIndex, 0, { ...rows[rowIndex] }); setRows(r); onChange(r); }} style={{ padding: '0.125rem 0.5rem', fontSize: '0.75rem', color: '#4f46e5', background: 'transparent', border: '1px solid #4f46e5', borderRadius: '3px', cursor: 'pointer' }}>
                    Duplicate
                  </button>
                )}
              </div>
            </div>
            {subfields.map((sf) => (
              <div key={sf.fieldName} style={{ marginBottom: '0.5rem' }}>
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
                  value={String(row[sf.fieldName] ?? '')}
                  onChange={(e) => updateCell(rowIndex, sf.fieldName, e.target.value)}
                  disabled={disabled}
                />
              </div>
            ))}
          </div>
        ))}
        {!disabled && rows.length < maxRows && (
          <button
            type="button"
            onClick={addRow}
            style={{
              marginTop: '0.5rem',
              padding: '0.375rem 0.75rem',
              border: '1px solid #4f46e5',
              borderRadius: '4px',
              background: '#4f46e5',
              color: '#fff',
              fontSize: '0.875rem',
              cursor: 'pointer',
            }}
          >
            + Add Row
          </button>
        )}
      </div>
    </div>
  );
}
