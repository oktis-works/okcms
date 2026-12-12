#!/usr/bin/env bun
import { Command } from 'commander';
import { initCommand } from './commands/init';
import { templateCommand } from './commands/template';
import { resolve } from 'path';
import { fileURLToPath } from 'url';

const __dirname = resolve(fileURLToPath(import.meta.url), '..');

const program = new Command();

program
  .name('create-okcms')
  .description('Scaffolding CLI for OkCMS projects')
  .version('1.0.0');

program
  .command('init <project-name>')
  .description('Create a new OkCMS project')
  .option('-t, --template <template>', 'Template to use (default, blog, ecommerce, minimal)')
  .option('--no-git', 'Skip git initialization')
  .option('--package-manager <manager>', 'Package manager (bun, npm, yarn, pnpm)', 'bun')
  .option('--skip-install', 'Skip dependency installation')
  .option('-d, --description <text>', 'Project description')
  .option('-a, --author <name>', 'Author name')
  .action(initCommand);

program
  .command('template')
  .description('Manage templates')
  .addCommand(templateCommand);

program.parse();