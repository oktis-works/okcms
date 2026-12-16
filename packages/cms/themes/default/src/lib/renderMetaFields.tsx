'use client';

import { cn } from './utils';

/**
 * Render meta fields from DynamicFields as a definition list
 * Usage: <MetaFields fields={page.fields} />
 */
export function MetaFields({ fields, className, skipKeys = [] }: { fields: Record<string, unknown>; className?: string; skipKeys?: string[] }) {
  const entries = Object.entries(fields ?? {}).filter(([key]) => !skipKeys.includes(key));

  if (entries.length === 0) return null;

  return (
    <dl className={cn('grid gap-y-4 gap-x-6 sm:grid-cols-2', className)}>
      {entries.map(([key, value]) => {
        const label = key
          .replace(/([A-Z])/g, ' $1')
          .replace(/^./, str => str.toUpperCase())
          .replace(/_/g, ' ');

        return (
          <div key={key} className="space-y-1">
            <dt className="text-sm font-medium text-muted-foreground">{label}</dt>
            <dd className="text-sm">
              {renderMetaValue(value)}
            </dd>
          </div>
        );
      })}
    </dl>
  );
}

/**
 * Render meta fields as a table
 */
export function MetaFieldsTable({ fields, className, skipKeys = [] }: { fields: Record<string, unknown>; className?: string; skipKeys?: string[] }) {
  const entries = Object.entries(fields ?? {}).filter(([key]) => !skipKeys.includes(key));

  if (entries.length === 0) return null;

  return (
    <table className={cn('w-full text-sm', className)}>
      <tbody>
        {entries.map(([key, value]) => {
          const label = key
            .replace(/([A-Z])/g, ' $1')
            .replace(/^./, str => str.toUpperCase())
            .replace(/_/g, ' ');

          return (
            <tr key={key} className="border-t border-muted/50">
              <th className="text-left py-2 font-medium text-muted-foreground w-1/3">{label}</th>
              <td className="py-2">{renderMetaValue(value)}</td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

/**
 * Render a single meta value based on its type
 */
function renderMetaValue(value: unknown): React.ReactNode {
  if (value === null || value === undefined) {
    return <span className="text-muted-foreground">—</span>;
  }

  // Choice object { value, label } resolved by the field merger
  if (typeof value === 'object' && !Array.isArray(value) && 'value' in value && 'label' in value) {
    return <span className="text-sm">{String((value as { label: unknown }).label)}</span>;
  }

  if (Array.isArray(value)) {
    if (value.length === 0) return <span className="text-muted-foreground">—</span>;
    return (
      <ul className="list-disc list-inside space-y-1 text-sm">
        {value.map((item, i) => (
          <li key={i}>{renderMetaValue(item)}</li>
        ))}
      </ul>
    );
  }

  if (typeof value === 'object') {
    const record = value as Record<string, unknown>;
    const entries = Object.entries(record).filter(
      ([, item]) => item !== null && item !== undefined && item !== ''
    );
    if (entries.length === 0) return <span className="text-muted-foreground">—</span>;
    return (
      <dl className="grid gap-y-2 gap-x-4 text-sm">
        {entries.map(([key, item]) => (
          <div key={key} className="col-span-2">
            <dt className="text-xs font-medium text-muted-foreground">{key.replace(/([A-Z])/g, ' $1').replace(/^./, str => str.toUpperCase()).replace(/_/g, ' ')}</dt>
            <dd className="text-sm">{renderMetaValue(item)}</dd>
          </div>
        ))}
      </dl>
    );
  }

  if (typeof value === 'boolean') {
    return value ? (
      <span className="inline-flex items-center gap-1 text-green-600 text-sm">
        <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" /></svg>
        Yes
      </span>
    ) : (
      <span className="inline-flex items-center gap-1 text-red-600 text-sm">
        <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
        No
      </span>
    );
  }

  // Check if it's a URL
  if (typeof value === 'string' && /^https?:\/\//.test(value)) {
    return <a href={value} target="_blank" rel="noopener noreferrer" className="text-primary hover:underline text-sm">{value}</a>;
  }

  // Check if it's an email
  if (typeof value === 'string' && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) {
    return <a href={`mailto:${value}`} className="text-primary hover:underline text-sm">{value}</a>;
  }

  return <span className="text-sm">{String(value)}</span>;
}

/**
 * Get a single meta field value with fallback
 */
export function getMetaField(fields: Record<string, unknown>, key: string, fallback: unknown = null): unknown {
  return fields?.[key] ?? fallback;
}

/**
 * Check if a meta field exists and has a truthy value
 */
export function hasMetaField(fields: Record<string, unknown>, key: string): boolean {
  const value = fields?.[key];
  if (value === null || value === undefined) return false;
  if (typeof value === 'string') return value.trim() !== '';
  if (Array.isArray(value)) return value.length > 0;
  if (typeof value === 'object') return Object.keys(value).length > 0;
  return Boolean(value);
}