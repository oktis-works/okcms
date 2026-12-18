import { useEffect, useState } from 'react';

export interface FlexibleContentProps {
  fieldType?: string;
  fieldName: string;
  label: string;
  value: unknown;
  config: Record<string, unknown>;
  onChange: (value: unknown) => void;
  required?: boolean;
  disabled?: boolean;
}

export function FlexibleContentField({ label, value, config, onChange, required, disabled }: FlexibleContentProps): React.ReactElement {
  const layouts: Array<{ name: string; label: string; fields: Array<{ fieldName: string; type: string; label: string }> }> = Array.isArray(config.layouts) ? config.layouts : [];
  const [blocks, setBlocks] = useState<Array<{ layout: string; [field: string]: unknown }>>(Array.isArray(value) ? (value as Array<{ layout: string; [field: string]: unknown }>) : []);

  useEffect(() => {
    setBlocks(Array.isArray(value) ? (value as Array<{ layout: string; [field: string]: unknown }>) : []);
  }, [value]);

  const layoutMap = new Map(layouts.map((l) => [l.name, l]));

  const addBlock = (layoutName: string) => {
    const layout = layoutMap.get(layoutName);
    if (!layout) return;
    const block: { layout: string; [field: string]: unknown } = { layout: layoutName };
    layout.fields.forEach((f) => { block[f.fieldName] = ''; });
    const next = [...blocks, block];
    setBlocks(next);
    onChange(next);
  };

  const removeBlock = (index: number) => {
    const next = blocks.filter((_, i) => i !== index);
    setBlocks(next);
    onChange(next);
  };

  const updateCell = (blockIndex: number, fieldName: string, val: string) => {
    const next = blocks.map((b, i) => (i === blockIndex ? { ...b, [fieldName]: val } : b));
    setBlocks(next);
    onChange(next);
  };

  return (
    <div style={{ marginBottom: '1rem' }}>
      <label style={{ display: 'block', marginBottom: '0.5rem', fontWeight: 500 }}>
        {label}{required && ' <span style="color:red">*</span>'}{' '}
      </label>
      <div style={{ border: '1px solid #ccc', borderRadius: '4px', padding: '0.5rem' }}>
        {!disabled && (
          <div style={{ marginBottom: '0.75rem', display: 'flex', gap: '0.25rem', flexWrap: 'wrap' }}>
            {layouts.map((layout) => (
              <button key={layout.name} type="button" onClick={() => addBlock(layout.name)} style={{
                padding: '0.375rem 0.75rem',
                border: '1px solid #4f46e5',
                borderRadius: '4px',
                background: '#4f46e5',
                color: '#fff',
                fontSize: '0.875rem',
                cursor: 'pointer',
              }}>
                + {layout.label}
              </button>
            ))}
          </div>
        )}
        {blocks.map((block, blockIndex) => {
          const layout = layoutMap.get(block.layout);
          return (
            <div key={blockIndex} style={{ border: '1px solid #eee', borderRadius: '4px', padding: '0.5rem', marginBottom: '0.5rem', background: '#fafafa' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem' }}>
                <span style={{ fontSize: '0.875rem', fontWeight: 500 }}>{layout?.label || block.layout}</span>
                {!disabled && (
                  <button type="button" onClick={() => removeBlock(blockIndex)} style={{ padding: '0.125rem 0.5rem', fontSize: '0.75rem', color: '#ef4444', background: 'transparent', border: '1px solid #ef4444', borderRadius: '3px', cursor: 'pointer' }}>
                    Remove
                  </button>
                )}
              </div>
              {layout?.fields.map((sf) => (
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
                    value={String(block[sf.fieldName] ?? '')}
                    onChange={(e) => updateCell(blockIndex, sf.fieldName, e.target.value)}
                    disabled={disabled}
                  />
                </div>
              ))}
            </div>
          );
        })}
      </div>
    </div>
  );
}
