import { Hono } from 'hono';


import { authRoutes } from './auth';
import { contentRoutes } from './content';
import { mediaRoutes } from './media';
import { storageRoutes } from './storage';
import { usersRoutes } from './users';
import { settingsRoutes } from './settings';
import { themesRoutes } from './themes';
import { pluginsRoutes } from './plugins';
import { webhooksRoutes } from './webhooks';
import { apiKeysRoutes } from './api-keys';
import { commentsRoutes } from './comments';
import { taxonomiesRoutes } from './taxonomies';
import { menusRoutes } from './menus';
import { auditRoutes } from './audit';
import { i18nRoutes } from './i18n';
import { i18nTranslationRoutes } from './i18n-translations';
import { seoRoutes } from './seo';
import { fieldGroupsRoutes } from './field-groups';
import { revisionsRoutes } from './revisions';
import { schedulingRoutes } from './scheduling';
import { pluginSystemRoutes } from './plugin-system';
import { dashboardRoutes } from './dashboard';
import { collaborationRoutes } from './collaboration';
import { blocksRoutes } from './blocks';
import { emailTemplatesRoutes } from './email-templates';
import { searchRoutes } from './search';
import { notificationsRoutes } from './notifications';

export const apiRoutes = new Hono()
  .route('/auth', authRoutes)
  .route('/content', contentRoutes)
  .route('/media', storageRoutes)
  .route('/media', mediaRoutes)
  .route('/users', usersRoutes)
  .route('/settings', settingsRoutes)
  .route('/themes', themesRoutes)
  .route('/plugins', pluginsRoutes)
  .route('/webhooks', webhooksRoutes)
  .route('/api-keys', apiKeysRoutes)
  .route('/comments', commentsRoutes)
  .route('/taxonomies', taxonomiesRoutes)
  .route('/menus', menusRoutes)
  .route('/audit-logs', auditRoutes)
  .route('/i18n', i18nRoutes)
  .route('/i18n', i18nTranslationRoutes)
  .route('/seo', seoRoutes)
  .route('/field-groups', fieldGroupsRoutes)
  .route('/revisions', revisionsRoutes)
  .route('/scheduling', schedulingRoutes)
  .route('/plugin-system', pluginSystemRoutes)
  .route('/dashboard', dashboardRoutes)
  .route('/collaboration', collaborationRoutes)
  .route('/blocks', blocksRoutes)
  .route('/email-templates', emailTemplatesRoutes)
  .route('/notifications', notificationsRoutes)
  .route('/search', searchRoutes);
