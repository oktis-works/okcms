import { readFile } from 'fs/promises';

function getTopCategories(obj) {
  const cats = {};
  for (const [key, value] of Object.entries(obj)) {
    if (value && typeof value === 'object' && !Array.isArray(value)) {
      cats[key] = Object.keys(value);
    }
  }
  return cats;
}

async function main() {
  const enContent = await readFile('/home/judah/projetos/proposal-cms-dev/packages/cms/src/server/i18n/locales/en.json', 'utf-8');
  const enData = JSON.parse(enContent);
  const enCats = getTopCategories(enData.cms);

  console.log('Categorias em en.json (cms.):');
  for (const [cat, subkeys] of Object.entries(enCats)) {
    console.log(`  cms.${cat}: ${subkeys.length} chaves`);
  }

  const locales = [
    'ar-SA', 'de-DE', 'es-ES', 'fa-IR', 'fr-FR', 'he-IL', 'it-IT',
    'ja-JP', 'ko-KR', 'pt-BR', 'pt-PT', 'ru-RU', 'zh-CN'
  ];

  for (const locale of locales) {
    try {
      const content = await readFile(`/home/judah/projetos/proposal-cms-dev/packages/cms/src/server/i18n/locales/${locale}.json`, 'utf-8');
      const data = JSON.parse(content);
      const cats = getTopCategories(data.cms || data);
      
      const missingCats = Object.keys(enCats).filter(c => !cats[c]);
      const presentCats = Object.keys(cats).filter(c => enCats[c]);
      
      console.log(`\n=== ${locale} ===`);
      console.log(`  Categorias presentes: ${presentCats.length} / ${Object.keys(enCats).length}`);
      if (missingCats.length > 0) {
        console.log(`  Categorias FALTANDO: ${missingCats.join(', ')}`);
      }
      // Verificar chaves dentro das categorias presentes
      for (const cat of presentCats) {
        const enSubKeys = Object.keys(enCats[cat]);
        const locSubKeys = Object.keys(cats[cat]);
        const missingSub = enSubKeys.filter(k => !locSubKeys.includes(k));
        if (missingSub.length > 0) {
          console.log(`    cms.${cat}: faltando ${missingSub.length} chaves: ${missingSub.slice(0, 5).join(', ')}${missingSub.length > 5 ? '...' : ''}`);
        }
      }
    } catch (e) {
      console.log(`${locale}: ERRO - ${e.message}`);
    }
  }
}

main().catch(console.error);
