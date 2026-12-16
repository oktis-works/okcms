import { Routes, Route, Navigate, useParams } from 'react-router-dom';
import { Layout } from '@/components/layout/Layout';
import { LoginPage } from '@/pages/auth/LoginPage';
import { RegisterPage } from '@/pages/auth/RegisterPage';
import { ForgotPasswordPage } from '@/pages/auth/ForgotPasswordPage';
import { ResetPasswordPage } from '@/pages/auth/ResetPasswordPage';
import { DashboardPage } from '@/pages/dashboard/DashboardPage';
import { ContentListPage } from '@/pages/content/ContentListPage';
import { ContentTypeFormPage } from '@/pages/content-types/ContentTypeFormPage';
import { ContentTypesPage } from '@/pages/content-types/ContentTypesPage';
import { SchedulingPage } from '@/pages/scheduling/SchedulingPage';
import { SchedulingListPage } from '@/pages/scheduling/SchedulingListPage';
import { TranslationsPage } from '@/pages/translations/TranslationsPage';
import { RevisionsPage } from '@/pages/revisions/RevisionsPage';
import { ContentEditPage } from '@/pages/content/ContentEditPage';
import { MediaLibraryPage } from '@/pages/media/MediaLibraryPage';
import { SettingsPage } from '@/pages/settings/SettingsPage';
import { SettingsHistoryPage } from '@/pages/settings/SettingsHistoryPage';
import { EmailTemplatesPage } from '@/pages/settings/EmailTemplatesPage';
import { UsersPage } from '@/pages/users/UsersPage';
import { RolesPage } from '@/pages/users/RolesPage';
import { ThemesPage } from '@/pages/themes/ThemesPage';
import { ThemeConfigHistoryPage } from '@/pages/themes/ThemeConfigHistoryPage';
import { ThemeConfigHistoryListPage } from '@/pages/themes/ThemeConfigHistoryListPage';
import { PluginsPage } from '@/pages/plugins/PluginsPage';
import { WebhooksPage } from '@/pages/webhooks/WebhooksPage';
import { APIKeysPage } from '@/pages/api-keys/APIKeysPage';
import { CommentsPage } from '@/pages/comments/CommentsPage';
import { TaxonomiesPage } from '@/pages/taxonomies/TaxonomiesPage';
import { TaxonomyTermsPage } from '@/pages/taxonomies/TaxonomyTermsPage';
import { MenusPage } from '@/pages/menus/MenusPage';
import { FieldGroupsPage } from '@/pages/field-groups/FieldGroupsPage';
import FieldGroupEditor from '@/pages/field-groups/FieldGroupEditor';
import { AuditLogsPage } from '@/pages/audit-logs/AuditLogsPage';
import { CollaborationPage } from '@/pages/collaboration/CollaborationPage';
import { ProfilePage } from '@/pages/profile/ProfilePage';
import { PluginPageRouter } from '@/pages/PluginPageRouter';
import { useAuth } from '@/hooks/useAuth';
import { useContentTypes } from '@/hooks/useContentTypes';


function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { isAuthenticated, isLoading } = useAuth();

  if (isLoading) {
    return (
      <div className="flex h-screen items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  return <>{children}</>;
}

function LoadingScreen() {
  return (
    <div className="flex h-screen items-center justify-center">
      <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
    </div>
  );
}

/** `/content` no longer lists every type: it goes to the first type listing. */
function ContentIndexRedirect() {
  const { data: types = [], isLoading } = useContentTypes();
  if (isLoading) return <LoadingScreen />;
  if (types.length === 0) return <Navigate to="/content-types" replace />;
  return <Navigate to={`/content/${types[0].slug}`} replace />;
}

/** Keeps old `/content/create/:typeId?` links working. */
function LegacyCreateRedirect() {
  const { typeId } = useParams();
  const { data: types = [], isLoading } = useContentTypes();
  if (isLoading) return <LoadingScreen />;
  const type = types.find((candidate) => candidate.id === typeId || candidate.slug === typeId);
  if (!type) return <Navigate to="/content" replace />;
  return <Navigate to={`/content/${type.slug}/new`} replace />;
}

function PublicRoute({ children }: { children: React.ReactNode }) {
  const { isAuthenticated, isLoading } = useAuth();

  if (isLoading) {
    return (
      <div className="flex h-screen items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
      </div>
    );
  }

  if (isAuthenticated) {
    return <Navigate to="/" replace />;
  }

  return <>{children}</>;
}

export function App() {
  return (
    <Routes>
        <Route path="/login" element={<PublicRoute><LoginPage /></PublicRoute>} />
        <Route path="/register" element={<PublicRoute><RegisterPage /></PublicRoute>} />
        <Route path="/forgot-password" element={<PublicRoute><ForgotPasswordPage /></PublicRoute>} />
        <Route path="/reset-password" element={<PublicRoute><ResetPasswordPage /></PublicRoute>} />
        <Route element={<ProtectedRoute><Layout /></ProtectedRoute>}>
          <Route path="/" element={<DashboardPage />} />
          <Route path="content" element={<ContentIndexRedirect />} />
          <Route path="content/:typeSlug" element={<ContentListPage />} />
          <Route path="content/:typeSlug/new" element={<ContentEditPage />} />
          <Route path="content/:typeSlug/taxonomy/:taxonomySlug" element={<TaxonomyTermsPage />} />
          <Route path="content/create" element={<LegacyCreateRedirect />} />
          <Route path="content/create/:typeId" element={<LegacyCreateRedirect />} />
          <Route path="content-types" element={<ContentTypesPage />} />
          <Route path="content-types/:id" element={<ContentTypeFormPage />} />
          <Route path="scheduling" element={<SchedulingPage />} />
          <Route path="scheduling/list" element={<SchedulingListPage />} />
          <Route path="translations" element={<TranslationsPage />} />
          <Route path="revisions" element={<RevisionsPage />} />
          <Route path="content/edit/:id" element={<ContentEditPage />} />
          <Route path="media" element={<MediaLibraryPage />} />
          <Route path="comments" element={<CommentsPage />} />
          <Route path="users" element={<UsersPage />} />
          <Route path="roles" element={<RolesPage />} />
          <Route path="taxonomies" element={<TaxonomiesPage />} />
          <Route path="menus" element={<MenusPage />} />
          <Route path="field-groups" element={<FieldGroupsPage />} />
          <Route path="field-groups/new" element={<FieldGroupEditor />} />
          <Route path="field-groups/:uuid" element={<FieldGroupEditor />} />
          <Route path="settings" element={<SettingsPage />} />
          <Route path="settings/history" element={<SettingsHistoryPage />} />
          <Route path="settings/email-templates" element={<EmailTemplatesPage />} />
          <Route path="themes" element={<ThemesPage />} />
          <Route path="themes/history" element={<ThemeConfigHistoryListPage />} />
          <Route path="themes/:id/history" element={<ThemeConfigHistoryPage />} />
          <Route path="plugins" element={<PluginsPage />} />
          <Route path="webhooks" element={<WebhooksPage />} />
          <Route path="api-keys" element={<APIKeysPage />} />
          <Route path="audit-logs" element={<AuditLogsPage />} />
          <Route path="collaboration" element={<CollaborationPage />} />
          <Route path="profile" element={<ProfilePage />} />
          <Route path="plugins/:slug/*" element={<PluginPageRouter />} />
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}