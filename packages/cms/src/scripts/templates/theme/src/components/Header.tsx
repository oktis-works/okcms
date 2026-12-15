export function Header({ menus: _menus, user: _user }: any) {
  return (
    <header className="border-b">
      <div className="container mx-auto px-4 py-4 flex items-center justify-between">
        <a href="/" className="text-xl font-bold">{{themeName}}</a>
      </div>
    </header>
  );
}
