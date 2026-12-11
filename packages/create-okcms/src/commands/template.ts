import { Command } from 'commander';
import { getTemplates } from '../templates';

export const templateCommand = new Command('template')
  .description('Manage templates')
  .command('list')
  .description('List available templates')
  .action(() => {
    const templates = getTemplates();
    console.log('\nAvailable templates:');
    templates.forEach(t => {
      console.log(`  ${t.name} - ${t.label}`);
      console.log(`    ${t.description}`);
    });
    console.log('');
  });