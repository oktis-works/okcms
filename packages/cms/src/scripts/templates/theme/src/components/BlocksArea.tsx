export function BlocksArea({ blocks }: { blocks: any[] }) {
  if (blocks.length === 0) return null;
  return (
    <section className="py-20 bg-muted/30">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        {blocks.map((block) => (
          <div key={block.id} className="mb-12">
            <BlockRenderer block={block} />
          </div>
        ))}
      </div>
    </section>
  );
}

import { BlockRenderer } from './BlockRenderer';
