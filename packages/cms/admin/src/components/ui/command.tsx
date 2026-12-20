'use client';

import * as React from 'react';

import { cn } from '@/lib/utils';

export function Command({ className, children, ...props }: React.ComponentProps<'div'>) {
  return (
    <div
      className={cn('relative flex w-full min-w-0', className)}
      {...props}
    >
      {children}
    </div>
  );
}

export function CommandInput({
  className,
  ...props
}: React.ComponentProps<'input'> & { className?: string }) {
  return (
    <input
      autoComplete="off"
      spellCheck={false}
      className={cn(
        'flex h-11 w-full appearance-none rounded-md border border-input bg-transparent px-3 py-2 text-sm shadow-sm transition-colors file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50 md:focus-visible:ring-offset-0',
        className,
      )}
      {...props}
    />
  );
}

export function CommandList({ className, children, ...props }: React.ComponentProps<'ul'>) {
  return (
    <ul
      className={cn('max-h-96 overflow-y-auto overflow-x-hidden flex flex-col gap-1 p-1', className)}
      {...props}
    >
      {children}
    </ul>
  );
}

export function CommandItem({
  className,
  children,
  onSelect,
  ...props
}: React.ComponentProps<'li'> & {
  onSelect?: (event: React.MouseEvent | React.KeyboardEvent) => void;
}) {
  return (
    <li
      onClick={(e) => {
        onSelect?.(e);
      }}
      onKeyDown={(e) => {
        if (e.key === 'Enter') onSelect?.(e);
      }}
      className={cn(
        'cursor-default select-none rounded-sm px-2 py-1.5 text-sm outline-none focus:bg-accent focus:text-accent-foreground data-[disabled]:pointer-events-none data-[disabled]:opacity-50',
        className,
      )}
      {...props}
    >
      {children}
    </li>
  );
}

export function CommandEmpty({ className, children }: React.ComponentProps<'p'>) {
  return <p className={cn('text-sm text-muted-foreground', className)}>{children}</p>;
}

export function CommandSeparator({ className }: React.ComponentProps<'li'>) {
  return <li className={cn('-mx-1 h-px bg-border', className)} />;
}

export function CommandGroup({ className, children, ...props }: React.ComponentProps<'h2'>) {
  return (
    <h2 className={cn('px-2 py-1.5 text-xs font-semibold text-muted-foreground', className)} {...props}>
      {children}
    </h2>
  );
}

export function CommandMatcher({
  query,
  children,
}: {
  query: string;
  children: (item: { label: string; value: string }) => React.ReactNode;
}) {
  // Simple case-insensitive substring matcher with bold highlights on matches.
  const q = query.toLowerCase().trim();
  const matches = (label: string) => {
    const idx = label.toLowerCase().indexOf(q);
    return idx === -1 ? null : [{ from: idx, to: idx + q.length }];
  };
  return { matches };
}

export type CommandMatcherReturn = ReturnType<typeof CommandMatcher>;
