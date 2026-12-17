export function LocaleProvider({
  children,
  locale,
  translations,
}: {
  children: React.ReactNode;
  locale: string;
  translations: Record<string, string>;
}) {
  return <>{children}</>;
}
