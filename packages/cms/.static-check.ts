import { app } from './src/server/index';

const assets = [...new Bun.Glob('assets/*.js').scanSync({ cwd: './admin/dist' })];
const css = [...new Bun.Glob('assets/*.css').scanSync({ cwd: './admin/dist' })];
const paths = [
  '/admin',
  '/admin/',
  `/admin/${assets[0]}`,
  `/admin/${css[0]}`,
  '/favicon.svg',
  '/themes/default/theme.css',
  '/themes/default/client/entry.js',
];

for (const path of paths) {
  const res = await app.request(path);
  console.log(path, '->', res.status, res.headers.get('content-type'), res.headers.get('location') ?? '');
}
