export declare function useSettings(group?: string): {
    settings: any;
    isLoading: any;
    error: any;
    refresh: any;
    updateSetting: (key: string, value: unknown) => Promise<boolean>;
    bulkUpdate: (updates: Record<string, unknown>) => Promise<boolean>;
};
//# sourceMappingURL=useSettings.d.ts.map