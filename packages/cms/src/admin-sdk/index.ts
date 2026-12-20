// Admin SDK public exports.
// Todos os imports estão dentro do rootDir (src/), via admin-sdk-internal.
// Nenhum arquivo dentro de src/ importa diretamente de ../../admin/src/.
export { useApiClient } from '../admin-sdk-internal';
export { useAuth, useCurrentUser, type User } from '../admin-sdk-internal';
export { useSettings, useSiteSetting } from '../admin-sdk-internal';
export { useContentTypes, useContentType } from '../admin-sdk-internal';
export { useToast } from '../admin-sdk-internal';
export { useModal } from '../admin-sdk-internal';
export { useConfirm } from '../admin-sdk-internal';
export { useTranslation } from '../admin-sdk-internal';
export {
  registerNamespace,
  getRegisteredNamespaces,
  fetchCatalog,
} from '../admin-sdk-internal';
export { useDraftMode } from '../admin-sdk-internal';
export { useCollaboration } from '../admin-sdk-internal';
export { usePreview } from '../admin-sdk-internal';
export { useScheduling } from '../admin-sdk-internal';
export {
  registerAdminComponents,
  getAdminComponent,
  getAllAdminComponents,
  registerFieldTypeComponent,
  getFieldTypeComponent,
  loadPluginAdminBundle,
  getFailedBundles,
} from '../admin-sdk-internal';
export type { SlotName, SlotComponent, SlotRegistry } from '../admin-sdk-internal';
