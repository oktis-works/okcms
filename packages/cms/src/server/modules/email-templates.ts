import { Hono } from 'hono';
import { zValidator } from '@hono/zod-validator';
import { z } from 'zod';
import { requirePermission } from '../middleware/auth';
import { logger } from '../utils/logger';
import { getAvailableTemplates, getTemplateSource, saveTemplate, deleteTemplate, isValidTemplateName } from '../email-templates/render';

export const emailTemplatesRoutes = new Hono()

  // GET /api/v1/email-templates - List available templates
  .get('/', requirePermission('settings:read'), async (c) => {
    const templates = getAvailableTemplates();
    return c.json({ data: templates.map(name => ({ name })) });
  })

  // GET /api/v1/email-templates/:name - Read template source
  .get('/:name', requirePermission('settings:read'), async (c) => {
    const name = c.req.param('name');
    if (!isValidTemplateName(name)) {
      return c.json({ error: 'Nome de template inválido' }, 400);
    }
    const source = getTemplateSource(name);

    if (!source) {
      return c.json({ error: 'Template não encontrado' }, 404);
    }

    return c.json({ data: { name, source } });
  })

  // PUT /api/v1/email-templates/:name - Create or update a template
  .put('/:name', requirePermission('settings:write'), zValidator('json', z.object({
    source: z.string().min(1),
  })), async (c) => {
    const name = c.req.param('name');
    const { source } = c.req.valid('json');
    const requestId = c.get('requestId');

    if (!isValidTemplateName(name)) {
      return c.json({ error: 'Nome de template inválido' }, 400);
    }

    try {
      saveTemplate(name, source);
      logger.info('email-templates.updated', 'Template atualizado', { templateName: name, requestId });
      return c.json({ success: true, name });
    } catch (error) {
      logger.error('email-templates.update_failed', 'Falha ao salvar template', error as Error, { templateName: name, requestId });
      return c.json({ error: 'Falha ao salvar template' }, 500);
    }
  })

  // DELETE /api/v1/email-templates/:name - Remove a template file
  .delete('/:name', requirePermission('settings:write'), async (c) => {
    const name = c.req.param('name');
    const requestId = c.get('requestId');

    if (!isValidTemplateName(name)) {
      return c.json({ error: 'Nome de template inválido' }, 400);
    }

    try {
      const deleted = deleteTemplate(name);
      if (!deleted) {
        return c.json({ error: 'Template não encontrado' }, 404);
      }
      logger.info('email-templates.deleted', 'Template deleted', { templateName: name, requestId });
      return c.json({ success: true, name });
    } catch (error) {
      logger.error('email-templates.delete_failed', 'Failed to delete template', error as Error, { templateName: name, requestId });
      return c.json({ error: 'Falha ao excluir template' }, 500);
    }
  });