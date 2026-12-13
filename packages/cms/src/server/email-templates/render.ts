import { readFileSync, readdirSync, existsSync, writeFileSync, unlinkSync } from 'fs';
import { join } from 'path';
import Handlebars from 'handlebars';
import { PACKAGE_ROOT } from '../config';

const TEMPLATE_NAME_PATTERN = /^[A-Za-z0-9_-]+$/;

function findTemplatesDir(): string {
  const candidates = [
    join(PACKAGE_ROOT, 'dist', 'server', 'email-templates'), // published package
    join(PACKAGE_ROOT, 'src', 'server', 'email-templates'),   // development
  ];
  for (const dir of candidates) {
    if (existsSync(dir)) return dir;
  }
  // Fallback to development path
  return join(PACKAGE_ROOT, 'src', 'server', 'email-templates');
}

const TEMPLATES_DIR = findTemplatesDir();

function templatePath(templateName: string): string {
  if (!TEMPLATE_NAME_PATTERN.test(templateName)) {
    throw new Error(`Invalid email template name: ${templateName}`);
  }
  return join(TEMPLATES_DIR, `${templateName}.hbs`);
}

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
  const filePath = templatePath(templateName);
  if (!existsSync(filePath)) return null;
  return readFileSync(filePath, 'utf-8');
}

export function saveTemplate(templateName: string, source: string): void {
  const filePath = templatePath(templateName);
  writeFileSync(filePath, source, 'utf-8');
  templateCache.delete(templateName);
}

export function deleteTemplate(templateName: string): boolean {
  const filePath = templatePath(templateName);
  if (!existsSync(filePath)) return false;
  unlinkSync(filePath);
  templateCache.delete(templateName);
  return true;
}

export function isValidTemplateName(templateName: string): boolean {
  return TEMPLATE_NAME_PATTERN.test(templateName);
}