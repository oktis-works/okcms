import { readFileSync, readdirSync, existsSync, writeFileSync } from 'fs';
import { join } from 'path';
import Handlebars from 'handlebars';

const TEMPLATES_DIR = join(process.cwd(), 'packages/cms/src/server/email-templates');

const templateCache = new Map<string, HandlebarsTemplateDelegate<any>>();

export interface TemplateData {
  [key: string]: unknown;
}

export function renderTemplate(templateName: string, data: TemplateData): string {
  let template = templateCache.get(templateName);

  if (!template) {
    const templatePath = join(TEMPLATES_DIR, `${templateName}.hbs`);
    const templateSource = readFileSync(templatePath, 'utf-8');
    template = Handlebars.compile(templateSource);
    templateCache.set(templateName, template);
  }

  return template(data);
}

export function getAvailableTemplates(): string[] {
  if (!existsSync(TEMPLATES_DIR)) return [];
  return readdirSync(TEMPLATES_DIR)
    .filter((f: string) => f.endsWith('.hbs'))
    .map((f: string) => f.replace('.hbs', ''));
}

export function getTemplateSource(templateName: string): string | null {
  const templatePath = join(TEMPLATES_DIR, `${templateName}.hbs`);
  if (!existsSync(templatePath)) return null;
  return readFileSync(templatePath, 'utf-8');
}

export function saveTemplate(templateName: string, source: string): void {
  const templatePath = join(TEMPLATES_DIR, `${templateName}.hbs`);
  writeFileSync(templatePath, source, 'utf-8');
  templateCache.delete(templateName);
}