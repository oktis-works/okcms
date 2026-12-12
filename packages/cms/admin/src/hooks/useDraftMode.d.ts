import { ReactNode } from 'react';
interface DraftModeContextType {
    isPreview: boolean;
    isDraft: boolean;
    previewToken?: string;
    setDraftMode: (enabled: boolean, token?: string) => void;
    clearDraftMode: () => void;
}
interface DraftModeProviderProps {
    children: ReactNode;
    initialPreview?: boolean;
    initialDraft?: boolean;
    initialToken?: string;
}
export declare function DraftModeProvider({ children, initialPreview, initialDraft, initialToken }: DraftModeProviderProps): {};
export declare function useDraftMode(): DraftModeContextType;
export {};
//# sourceMappingURL=useDraftMode.d.ts.map