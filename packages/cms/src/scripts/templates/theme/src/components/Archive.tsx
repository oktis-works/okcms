export function Archive({ page, blocks, locale: _locale, isRTL: _isRTL }: any) {
  return (
    <main className="container mx-auto px-4 py-8">
      <h1>{page?.title}</h1>
      <BlocksArea blocks={blocks} />
    </main>
  );
}
