// Admin SDK public exports.
// Uses relative paths so tsc emits self-contained declarations (path aliases
// would leak into dist/types and break package consumers).
export { useApiClient } from '../../admin/src/hooks/useApiClient';
export { useAuth, useCurrentUser, type User } from '../../admin/src/hooks/useAuth';
export { useSettings, useSiteSetting } from '../../admin/src/hooks/useSettings';
export { useContentTypes, useContentType } from '../../admin/src/hooks/useContentTypes';
export { useToast } from '../../admin/src/hooks/useToast';
export { useModal } from '../../admin/src/hooks/useModal';
export { useConfirm } from '../../admin/src/hooks/useConfirm';
export { useTranslation } from '../../admin/src/hooks/useTranslation';
export {
  registerNamespace,
  getRegisteredNamespaces,
  fetchCatalog,
} from '../../admin/src/hooks/translation-context';
export { useDraftMode } from '../../admin/src/hooks/useDraftMode';
export { useCollaboration } from '../../admin/src/hooks/useCollaboration';
export { usePreview } from '../../admin/src/hooks/usePreview';
export { useScheduling } from '../../admin/src/hooks/useScheduling';
export {
  registerAdminComponents,
  getAdminComponent,
  getAllAdminComponents,
  registerFieldTypeComponent,
  getFieldTypeComponent,
  loadPluginAdminBundle,
  getFailedBundles,
} from '../../admin/src/lib/component-registry';
export type { SlotName, SlotComponent, SlotRegistry } from '../../admin/src/lib/component-registry';
