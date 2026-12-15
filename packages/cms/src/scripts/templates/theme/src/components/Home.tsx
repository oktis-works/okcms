import { BlocksArea } from './components/BlocksArea';

export function Home({ page, blocks, locale: _locale, isRTL: _isRTL }: any) {
  return (
    <main className="container mx-auto px-4 py-8">
      <h1>{page?.title}</h1>
      <div>{page?.excerpt}</div>
      <BlocksArea blocks={blocks} />
    </main>
  );
}
