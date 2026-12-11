interface UseTranslationReturn {
    t: (key: string, params?: Record<string, string | number>) => string;
    locale: string;
    setLocale: (locale: string) => Promise<void>;
    isLoading: boolean;
    translations: Record<string, string>;
}
export declare function useTranslation(): UseTranslationReturn;
export {};
//# sourceMappingURL=useTranslation.d.ts.map