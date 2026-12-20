// Tipo abstrato de banco para injeção no PluginAPI.
// O plugin-sdk não importa de server/db; o servidor injeta a instância
// concreta (drizzle) em runtime. Definido aqui para evitar acoplamento.
export interface DbClient {
  // Preenchido conforme plugins internos forem migrados.
  // Inicialmente amplo para não quebrar plugins existentes.
  [key: string]: unknown;
}
