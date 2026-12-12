export function BlockRenderer({ block }: { block: any }) {
  switch (block.type) {
    case 'hero':
      return <div>{block.name}</div>;
    default:
      return <div>Bloco: {block.name} ({block.type})</div>;
  }
}
