import { readFile } from 'fs/promises';

function flatten(obj, prefix = '') {
  const result = {};
  for (const [key, value] of Object.entries(obj)) {
    const fullKey = prefix ? `${prefix}.${key}` : key;
    if (value && typeof value === 'object' && !Array.isArray(value)) {
      Object.assign(result, flatten(value, fullKey));
    } else {
      result[fullKey] = value;
    }
  }
  return result;
}

async function main() {
  const locales = [
    'ar-SA', 'de-DE', 'es-ES', 'fa-IR', 'fr-FR', 'he-IL', 'it-IT',
    'ja-JP', 'ko-KR', 'pt-BR', 'pt-PT', 'ru-RU', 'zh-CN'
  ];

  for (const locale of locales) {
    const path = `/home/judah/projetos/proposal-cms-dev/packages/cms/src/server/i18n/locales/${locale}.json`;
    try {
      const content = await readFile(path, 'utf-8');
      const data = JSON.parse(content);
      const flat = flatten(data);
      console.log(`${locale}: ${Object.keys(flat).length} chaves`);
    } catch (e) {
      console.log(`${locale}: ERRO - ${e.message}`);
    }
  }
}

main().catch(console.error);
