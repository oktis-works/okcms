'use client';

import { cn } from '@/lib/utils';
import { forwardRef, useState, type ReactNode, useRef, useEffect } from 'react';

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
        )}
        {...props}
      >
        {children}
      </div>
    );
  }
);
PopoverContent.displayName = 'PopoverContent';