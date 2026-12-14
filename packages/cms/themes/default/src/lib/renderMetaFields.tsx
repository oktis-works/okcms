'use client';

import { cn } from './utils';

interface MetaField {
  key: string;
  label: string;
  value: unknown;
  type?: string;
}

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

  if (Array.isArray(value)) {
    return (
      <ul className="list-disc list-inside space-y-1">
        {value.map((item, i) => (
          <li key={i}>{renderMetaValue(item)}</li>
        ))}
      </ul>
    );
  }

  if (typeof value === 'object') {
    return <pre className="text-xs bg-muted p-2 rounded overflow-auto">{JSON.stringify(value, null, 2)}</pre>;
  }

  if (typeof value === 'boolean') {
    return value ? (
      <span className="inline-flex items-center gap-1 text-green-600">
        <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" /></svg>
        Yes
      </span>
    ) : (
      <span className="inline-flex items-center gap-1 text-red-600">
        <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
        No
      </span>
    );
  }

  // Check if it's a URL
  if (typeof value === 'string' && /^https?:\/\//.test(value)) {
    return <a href={value} target="_blank" rel="noopener noreferrer" className="text-primary hover:underline">{value}</a>;
  }

  // Check if it's an email
  if (typeof value === 'string' && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) {
    return <a href={`mailto:${value}`} className="text-primary hover:underline">{value}</a>;
  }

  return <span>{String(value)}</span>;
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