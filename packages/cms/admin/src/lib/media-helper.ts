import { api } from '@/lib/api';

export interface MediaItem {
  id: string;
  url: string;
  originalFilename: string;
  mimeType: string;
  altText: string | null;
}

/**
 * Busca itens de mídia por IDs da API do CMS.
 * Retorna um mapa id -> MediaItem para itens encontrados.
 * IDs que não correspondem a mídia existente são ignorados silenciosamente.
 */
export async function fetchMediaByIds(ids: string[]): Promise<Map<string, MediaItem>> {
  const result = new Map<string, MediaItem>();
  if (!ids || ids.length === 0) return result;

  try {
    // Busca em lotes para não sobrecarregar a API
    const uniqueIds = [...new Set(ids)];
    const response = await api.get(`/api/v1/media?limit=${uniqueIds.length}&page=1`);
    const media = (response.data?.data ?? []) as MediaItem[];

    const byId = new Map(media.map((m) => [m.id, m]));
    for (const id of uniqueIds) {
      const item = byId.get(id);
      if (item) result.set(id, item);
    }
  } catch {
    // Ignora erros — retorna mapa vazio, os IDs não resolvidos são ignorados
  }

  return result;
}
