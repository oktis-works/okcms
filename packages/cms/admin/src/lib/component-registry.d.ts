import { ComponentType } from 'react';
interface AdminComponent {
    [key: string]: ComponentType<any>;
}
export declare function registerAdminComponents(components: Record<string, ComponentType<any>>): void;
export declare function getAdminComponent(key: string): ComponentType<any> | undefined;
export declare function getAllAdminComponents(): AdminComponent;
export declare function lazyAdminComponent(importFn: () => Promise<{
    default: ComponentType<any>;
}>): ComponentType<any>;
export declare function registerCoreComponents(): void;
export {};
//# sourceMappingURL=component-registry.d.ts.map