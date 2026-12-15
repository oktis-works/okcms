import { BlocksArea } from './components/BlocksArea';

export function Post({ page, blocks, locale: _locale, isRTL: _isRTL }: any) {
  if (!page) return <div>Not found</div>;
  return (
    <article className="container mx-auto px-4 py-12">
      <h1>{page.title}</h1>
      <div>{page.excerpt}</div>
      <BlocksArea blocks={blocks} />
    </article>
  );
}
