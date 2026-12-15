import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { promises as fs } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';
import { copyTemplate, renderTemplate, copyCoreTheme } from './fs';

let root: string;
let src: string;
let dest: string;

beforeEach(async () => {
  root = await fs.mkdtemp(join(tmpdir(), 'create-okcms-fs-'));
  src = join(root, 'src');
  dest = join(root, 'dest');
  await fs.mkdir(src, { recursive: true });
});

afterEach(async () => {
  await fs.rm(root, { recursive: true, force: true });
});

describe('copyTemplate', () => {
  it('copies plain files and nested directories', async () => {
    await fs.mkdir(join(src, 'nested'));
    await fs.writeFile(join(src, 'plain.txt'), 'plain content');
    await fs.writeFile(join(src, 'nested', 'deep.txt'), 'deep content');

    await copyTemplate(src, dest, {});

    expect(await fs.readFile(join(dest, 'plain.txt'), 'utf-8')).toBe('plain content');
    expect(await fs.readFile(join(dest, 'nested', 'deep.txt'), 'utf-8')).toBe('deep content');
  });

  it('renders .hbs files with handlebars placeholders and strips the .hbs suffix', async () => {
    await fs.writeFile(
      join(src, 'package.json.hbs'),
      '{"name": "{{name}}", "version": "{{version}}"}'
    );

    await copyTemplate(src, dest, { name: 'my-site', version: '1.2.3' });

    const rendered = await fs.readFile(join(dest, 'package.json'), 'utf-8');
    expect(rendered).toBe('{"name": "my-site", "version": "1.2.3"}');
    // The .hbs file must not be copied to the destination
    await expect(fs.access(join(dest, 'package.json.hbs'))).rejects.toThrow();
  });

  it('copies non-.hbs files verbatim, without rendering placeholders', async () => {
    await fs.writeFile(join(src, 'raw.json'), '{"key": "{{name}}"}');

    await copyTemplate(src, dest, { name: 'not-rendered' });

    expect(await fs.readFile(join(dest, 'raw.json'), 'utf-8')).toBe('{"key": "{{name}}"}');
  });
});

describe('renderTemplate', () => {
  it('renders placeholders in a template file', async () => {
    const templatePath = join(root, 'greeting.hbs');
    await fs.writeFile(templatePath, 'Hello {{name}}, welcome to {{site}}!');

    const result = await renderTemplate(templatePath, { name: 'Ada', site: 'OkCMS' });

    expect(result).toBe('Hello Ada, welcome to OkCMS!');
  });
});

describe('copyCoreTheme', () => {
  it('copies the core theme into the project root', async () => {
    const projectRoot = join(root, 'project');

    await copyCoreTheme(projectRoot);

    const themeDir = join(projectRoot, 'themes', 'default');
    const entries = await fs.readdir(themeDir, { recursive: true });
    expect(entries).toContain('theme.json');
    // Ignore patterns must keep node_modules and log files out of the copy
    expect(entries.some(name => name === 'node_modules')).toBe(false);
    expect(entries.some(name => name.endsWith('.log'))).toBe(false);
  });
});
