type ToastType = 'success' | 'error' | 'warning' | 'info' | 'loading' | 'default';
interface ToastOptions {
    description?: string;
    action?: {
        label: string;
        onClick: () => void;
    };
    duration?: number;
}
export declare function useToast(): {
    toast: {
        (message: string, options?: ToastOptions & {
            type?: ToastType;
        }): any;
        success(message: string, options?: ToastOptions): any;
        error(message: string, options?: ToastOptions): any;
        warning(message: string, options?: ToastOptions): any;
        info(message: string, options?: ToastOptions): any;
        loading(message: string, options?: ToastOptions): any;
        dismiss(toastId?: string | number): any;
        promise<T>(promise: Promise<T>, messages: {
            loading: string;
            success: string;
            error: string;
        }): any;
    };
};
export {};
//# sourceMappingURL=useToast.d.ts.map