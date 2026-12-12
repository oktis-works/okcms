import { type ClassValue } from 'clsx';
export declare function cn(...inputs: ClassValue[]): any;
export declare function formatDate(date: string | Date, locale?: string): string;
export declare function formatDateTime(date: string | Date, locale?: string): string;
export declare function formatRelativeTime(date: string | Date, locale?: string): string;
export declare function truncate(str: string, length: number): string;
export declare function slugify(str: string): string;
export declare function getInitials(name: string): string;
export declare function debounce<T extends (...args: unknown[]) => unknown>(func: T, wait: number): (...args: Parameters<T>) => void;
export declare function generateId(): string;
//# sourceMappingURL=utils.d.ts.map