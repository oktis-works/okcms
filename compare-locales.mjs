import { readFile } from 'fs/promises';

const FILE = '/home/judah/projetos/proposal-cms-dev/packages/cms/src/server/i18n/locales/en.json';

/**
 * Achata completamente um objeto aninhado para chaves planas com ponto.
 */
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
  const enContent = await readFile(FILE, 'utf-8');
  const enData = JSON.parse(enContent);
  const enFlat = flatten(enData);
  const enKeys = Object.keys(enFlat).sort();

  console.log(`=== Comparação de chaves: en.json ===\n`);
  console.log(`Total de chaves em en.json: ${enKeys.length}\n`);

  const locales = [
    'ar-SA', 'de-DE', 'es-ES', 'fa-IR', 'fr-FR', 'he-IL', 'it-IT',
    'ja-JP', 'ko-KR', 'pt-BR', 'pt-PT', 'ru-RU', 'zh-CN'
  ];

  let totalMissing = 0;

  for (const locale of locales) {
    const path = `/home/judah/projetos/proposal-cms-dev/packages/cms/src/server/i18n/locales/${locale}.json`;
    try {
      const content = await readFile(path, 'utf-8');
      const data = JSON.parse(content);
      const flat = flatten(data);
      const keys = Object.keys(flat);

      const missing = enKeys.filter(k => !keys.includes(k));
      const extra = keys.filter(k => !enKeys.includes(k));
      const missingCount = missing.length;
      const extraCount = extra.length;
      totalMissing += missingCount;

      const pct = ((keys.length - missingCount) / enKeys.length * 100).toFixed(1);

      console.log(`--- ${locale}.json ---`);
      console.log(`  Chaves presentes: ${keys.length - missingCount} / ${enKeys.length} (${pct}%)`);
      console.log(`  Chaves faltando: ${missingCount}`);
      console.log(`  Chaves extras: ${extraCount}`);

      if (missingCount > 0 && missingCount <= 10) {
        console.log(`  Exemplos de faltando: ${missing.slice(0, 10).join(', ')}`);
      } else if (missingCount > 10) {
        console.log(`  Exemplos de faltando: ${missing.slice(0, 10).join(', ')} ... (${missingCount - 10} mais)`);
      }

      if (extraCount > 0 && extraCount <= 10) {
        console.log(`  Exemplos de extras: ${extra.slice(0, 10).join(', ')}`);
      } else if (extraCount > 10) {
        console.log(`  Exemplos de extras: ${extra.slice(0, 10).join(', ')} ... (${extraCount - 10} mais)`);
      }
      console.log('');
    } catch (e) {
      console.log(`--- ${locale}.json ---`);
      console.log(`  ERRO ao ler: ${e.message}\n`);
    }
  }

  console.log(`\n=== RESUMO ===`);
  console.log(`Total de chaves faltando em todos os arquivos: ${totalMissing}`);
}

main().catch(console.error);
