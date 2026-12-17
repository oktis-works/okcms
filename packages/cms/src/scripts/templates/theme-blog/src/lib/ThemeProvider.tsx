export function ThemeProvider({
  children,
  settings,
}: {
  children: React.ReactNode;
  settings: Record<string, unknown>;
}) {
  return <>{children}</>;
}
