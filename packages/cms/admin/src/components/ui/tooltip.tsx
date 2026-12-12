'use client';

import { cn } from '@/lib/utils';
import * as React from 'react';
import { forwardRef, useState, type ReactNode } from 'react';

interface TooltipProps {
  children: ReactNode;
  content: ReactNode;
  className?: string;
  side?: 'top' | 'right' | 'bottom' | 'left';
  align?: 'start' | 'center' | 'end';
  delayDuration?: number;
}

export const Tooltip = forwardRef<HTMLDivElement, TooltipProps>(
  ({ children, content, className, side = 'bottom', align = 'center', delayDuration = 200 }, ref) => {
    const [isVisible, setIsVisible] = useState(false);
    const [timeoutId, setTimeoutId] = useState<ReturnType<typeof setTimeout> | null>(null);

    const showTooltip = () => {
      if (timeoutId) clearTimeout(timeoutId);
      const id = setTimeout(() => setIsVisible(true), delayDuration);
      setTimeoutId(id);
    };

    const hideTooltip = () => {
      if (timeoutId) clearTimeout(timeoutId);
      setIsVisible(false);
    };

    return (
      <div
        ref={ref}
        className={cn('relative inline-block', className)}
        onMouseEnter={showTooltip}
        onMouseLeave={hideTooltip}
        onFocus={showTooltip}
        onBlur={hideTooltip}
      >
        {children}
        {isVisible && (
          <TooltipContent side={side} align={align}>
            {content}
          </TooltipContent>
        )}
      </div>
    );
  }
);
Tooltip.displayName = 'Tooltip';

interface TooltipTriggerProps extends React.HTMLAttributes<HTMLDivElement> {
  children: ReactNode;
  asChild?: boolean;
}

export const TooltipTrigger = forwardRef<HTMLDivElement, TooltipTriggerProps>(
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
TooltipTrigger.displayName = 'TooltipTrigger';

interface TooltipContentProps extends React.HTMLAttributes<HTMLDivElement> {
  className?: string;
  side?: 'top' | 'right' | 'bottom' | 'left';
  align?: 'start' | 'center' | 'end';
}

export const TooltipContent = forwardRef<HTMLDivElement, TooltipContentProps>(
  ({ className, side = 'bottom', align = 'center', children, ...props }, ref) => {
    return (
      <div
        ref={ref}
        className={cn(
          'absolute z-50 px-2 py-1 text-xs text-white bg-gray-900 rounded shadow-lg whitespace-nowrap',
          side === 'top' && 'bottom-full left-1/2 -translate-x-1/2 mb-1',
          side === 'bottom' && 'top-full left-1/2 -translate-x-1/2 mt-1',
          side === 'left' && 'right-full top-1/2 -translate-y-1/2 mr-1',
          side === 'right' && 'left-full top-1/2 -translate-y-1/2 ml-1',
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
TooltipContent.displayName = 'TooltipContent';

interface TooltipProviderProps {
  children: ReactNode;
}

export function TooltipProvider({ children }: TooltipProviderProps) {
  return <>{children}</>;
}