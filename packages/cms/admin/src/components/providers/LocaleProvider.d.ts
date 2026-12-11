declare const LOCALES: ({
    code: string;
    name: string;
    nativeName: string;
    rtl?: undefined;
} | {
    code: string;
    name: string;
    nativeName: string;
    rtl: boolean;
})[];
export declare function LocaleProvider({ children }: {
    children: React.ReactNode;
}): any;
export declare function useLocale(): any;
export { LOCALES };
//# sourceMappingURL=LocaleProvider.d.ts.map