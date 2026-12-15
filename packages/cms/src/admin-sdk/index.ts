// Relative paths keep the emitted declarations self-contained: tsc does not
// rewrite path aliases, so "@/hooks/*" would leak into dist/types unresolved
// and break for package consumers.
export { useApiClient } from '../../admin/src/hooks/useApiClient';
export { useCurrentUser, useAuth } from '../../admin/src/hooks/useAuth';
export { useSettings } from '../../admin/src/hooks/useSettings';
export { useToast } from '../../admin/src/hooks/useToast';
export { useModal } from '../../admin/src/hooks/useModal';
export { useConfirm } from '../../admin/src/hooks/useConfirm';
export { useTranslation } from '../../admin/src/hooks/useTranslation';
export { useDraftMode } from '../../admin/src/hooks/useDraftMode';
export { registerAdminComponents } from '../../admin/src/lib/component-registry';

// Types
export type { User } from '../../admin/src/components/providers/AuthProvider';
