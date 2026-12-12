export function Footer({ site }: any) {
  return (
    <footer className="border-t py-12">
      <div className="container mx-auto px-4">
        <p>{site?.title}</p>
      </div>
    </footer>
  );
}
