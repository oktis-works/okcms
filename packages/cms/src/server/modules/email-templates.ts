import { Hono } from 'hono';
import { zValidator } from '@hono/zod-validator';
import { z } from 'zod';
import { requirePermission } from '../middleware/auth';
import { logger } from '../utils/logger';
import { getAvailableTemplates, getTemplateSource, saveTemplate } from '../email-templates/render';

export const emailTemplatesRoutes = new Hono()

  // GET /api/v1/email-templates - Listar templates disponíveis
  .get('/', requirePermission('settings:read'), async (c) => {
    const templates = getAvailableTemplates();
    return c.json({ data: templates.map(name => ({ name })) });
  })

  // GET /api/v1/email-templates/:name - Obter conteúdo do template
  .get('/:name', requirePermission('settings:read'), async (c) => {
    const name = c.req.param('name');
    const source = getTemplateSource(name);

    if (!source) {
      return c.json({ error: 'Template não encontrado' }, 404);
    }

    return c.json({ data: { name, source } });
  })

  // PUT /api/v1/email-templates/:name - Salvar/atualizar template
  .put('/:name', requirePermission('settings:write'), zValidator('json', z.object({
    source: z.string().min(1),
  })), async (c) => {
    const name = c.req.param('name');
    const { source } = c.req.valid('json');
    const requestId = c.get('requestId');

    try {
      saveTemplate(name, source);
      logger.info('email-templates.updated', 'Template atualizado', { templateName: name, requestId });
      return c.json({ success: true, name });
    } catch (error) {
      logger.error('email-templates.update_failed', 'Falha ao salvar template', error as Error, { templateName: name, requestId });
      return c.json({ error: 'Falha ao salvar template' }, 500);
    }
  });