#!/usr/bin/env bun
import { Command } from 'commander';
import { initCommand } from './commands/init';
import { templateCommand } from './commands/template';
import { dirname, join } from 'path';
import { fileURLToPath } from 'url';
import { readFileSync } from 'fs';

const __dirname = dirname(fileURLToPath(import.meta.url));

const pkg = JSON.parse(readFileSync(join(__dirname, '..', 'package.json'), 'utf-8'));

const program = new Command();

program
  .name('create-okcms')
  .description('Scaffolding CLI for OkCMS projects')
  .version(pkg.version);

program
  .argument('<project-name>', 'Name of the project to create')
  .option('-t, --template <template>', 'Template to use (default, blog, ecommerce, minimal)')
  .option('--no-git', 'Skip git initialization')
  .option('--package-manager <manager>', 'Package manager (bun, npm, yarn, pnpm)', 'bun')
  .option('--skip-install', 'Skip dependency installation')
  .option('-d, --description <text>', 'Project description')
  .option('-a, --author <name>', 'Author name')
  .action(async (projectName, options) => {
    // Pass a range that resolves to the latest published version of this CLI's
    // okcms dependency, so new projects start on the current release line.
    const okcmsRange = `^${pkg.version}`;
    await initCommand(projectName, options, okcmsRange, pkg.version);
  });

program
  .command('init <project-name>')
  .description('Create a new OkCMS project')
  .option('-t, --template <template>', 'Template to use (default, blog, ecommerce, minimal)')
  .option('--no-git', 'Skip git initialization')
  .option('--package-manager <manager>', 'Package manager (bun, npm, yarn, pnpm)', 'bun')
  .option('--skip-install', 'Skip dependency installation')
  .option('-d, --description <text>', 'Project description')
  .option('-a, --author <name>', 'Author name')
  .action(async (projectName, options) => {
    // Pass a range that resolves to the latest published version of this CLI's
    // okcms dependency, so new projects start on the current release line.
    const okcmsRange = `^${pkg.version}`;
    await initCommand(projectName, options, okcmsRange, pkg.version);
  });

program
  .command('template')
  .description('Manage templates')
  .addCommand(templateCommand);

program.parse();