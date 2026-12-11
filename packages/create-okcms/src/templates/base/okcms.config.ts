/**
 * Configuração do projeto OkCMS.
 * Variáveis sensíveis ficam em `.env`.
 */
export default {
  site: {
    title: '{{projectName}}',
    description: '{{description}}',
  },
  theme: {
    active: 'default',
  },
  admin: {
    path: '/admin',
  },
  i18n: {
    defaultLocale: 'pt-BR',
    locales: ['pt-BR'],
  },
  media: {
    storage: {
      driver: 'local',
      drivers: {
        local: {
          path: './storage/media',
          url: '/storage/media',
        },
      },
      fallback: ['local'],
    },
  },
};
