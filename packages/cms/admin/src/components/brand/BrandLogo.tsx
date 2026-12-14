import horizontalLogo from '@/assets/brand/logo-horizontal.svg';
import squareLogo from '@/assets/brand/logo-square.svg';
import { cn } from '@/lib/utils';

/**
 * Horizontal brand logo. The artwork uses gold and white on a dark base, so it
 * sits on a fixed dark plate and reads the same in light and dark themes.
 */
export function BrandLogo({ size = 'md', className }: { size?: 'sm' | 'md'; className?: string }) {
  return (
    <span
      className={cn(
        'inline-flex items-center justify-center rounded-lg bg-[#090909]',
        size === 'sm' ? 'px-2 py-1' : 'px-3 py-2',
        className
      )}
    >
      <img
        src={horizontalLogo}
        alt="OkCMS"
        className={cn('w-auto', size === 'sm' ? 'h-5' : 'h-6')}
      />
    </span>
  );
}

/** Square brand mark. It carries its own dark background, so it fits any surface. */
export function BrandMark({ className }: { className?: string }) {
  return <img src={squareLogo} alt="OkCMS" className={cn('rounded-lg', className)} />;
}
