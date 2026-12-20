// cn do theme-sdk: filter/join simples, SEM tailwind-merge.
// Mantido separado do core (que usa twMerge) para compatibilidade com
// tema-sdk.test.ts (espera cn('p-2', 'p-4') === 'p-2 p-4').
export function cn(...classes: (string | undefined | null | boolean)[]): string {
  return classes.filter(Boolean).join(' ');
}
