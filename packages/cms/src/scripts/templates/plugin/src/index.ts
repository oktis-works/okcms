import { Plugin } from '@oktis-works/okcms/plugin-sdk';

const plugin: Plugin = {
  name: '{{pluginName}}',
  version: '1.0.0',

  hooks: {},
  jobs: {},

  async onLoad(api) {
    console.log('[{{pluginName}}] Carregado');
  },

  async onUnload(api) {
    console.log('[{{pluginName}}] Descarregado');
  },
};

export default plugin;
