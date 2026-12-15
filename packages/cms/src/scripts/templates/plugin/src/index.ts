import { Plugin } from '@oktis-works/okcms/plugin-sdk';

const plugin: Plugin = {
  name: '{{pluginName}}',
  version: '1.0.0',

  hooks: {},
  jobs: {},

  async onLoad(_api) {
    console.log('[{{pluginName}}] Loaded');
  },

  async onUnload(_api) {
    console.log('[{{pluginName}}] Unloaded');
  },
};

export default plugin;
