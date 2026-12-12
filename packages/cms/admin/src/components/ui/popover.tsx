'use client';

import { cn } from '@/lib/utils';
import * as React from 'react';
import { forwardRef, type ReactNode } from 'react';

interface PopoverProps {
  children: ReactNode;
  className?: string;
}

export const Popover = forwardRef<HTMLDivElement, PopoverProps>(
  ({ children, className, ...props }, ref) => {
    return (
      <div ref={ref} className={cn('relative inline-block', className)} {...props}>
        {children}
      </div>
    );
  }
);
Popover.displayName = 'Popover';

interface PopoverTriggerProps extends React.HTMLAttributes<HTMLDivElement> {
  children: ReactNode;
  asChild?: boolean;
}

export const PopoverTrigger = forwardRef<HTMLDivElement, PopoverTriggerProps>(
  ({ children, asChild, ...props }, ref) => {
    if (asChild && React.isValidElement(children)) {
      const child = children as React.ReactElement<Record<string, unknown>>;
      return React.cloneElement(child, { ...props, ...child.props, ref } as Record<string, unknown>);
    }
    return (
      <div ref={ref} {...props}>
        {children}
      </div>
    );
  }
);
PopoverTrigger.displayName = 'PopoverTrigger';

interface PopoverContentProps extends React.HTMLAttributes<HTMLDivElement> {
  className?: string;
  side?: 'top' | 'right' | 'bottom' | 'left';
  align?: 'start' | 'center' | 'end';
}

export const PopoverContent = forwardRef<HTMLDivElement, PopoverContentProps>(
  ({ className, side = 'bottom', align = 'center', children, ...props }, ref) => {
    return (
      <div
        ref={ref}
        className={cn(
          'absolute z-50 w-64 origin-center rounded-md bg-popover p-4 text-popover-foreground shadow-md',
          side === 'top' && 'bottom-full left-1/2 -translate-x-1/2 mb-2',
          side === 'bottom' && 'top-full left-1/2 -translate-x-1/2 mt-2',
          side === 'left' && 'right-full top-1/2 -translate-y-1/2 mr-2',
          side === 'right' && 'left-full top-1/2 -translate-y-1/2 ml-2',
          align === 'start' && (side === 'top' || side === 'bottom') && 'left-0 -translate-x-0',
          align === 'end' && (side === 'top' || side === 'bottom') && 'right-0 -translate-x-0',
          align === 'start' && (side === 'left' || side === 'right') && 'top-0 -translate-y-0',
          align === 'end' && (side === 'left' || side === 'right') && 'bottom-0 -translate-y-0',
          className,
        )}
        {...props}
      >
        {children}
      </div>
    );
  }
);
PopoverContent.displayName = 'PopoverContent';