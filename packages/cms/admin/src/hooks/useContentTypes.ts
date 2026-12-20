import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';

/** A taxonomy attached to a content type. */
export interface ContentTypeTaxonomy {
  id: string;
  name: string;
  slug: string;
  hierarchical: boolean;
  labels: Record<string, unknown>;
}

export interface ContentType {
  id: string;
  name: string;
  slug: string;
  pluralLabel: string | null;
  singularLabel: string | null;
  hasArchive: boolean;
  singleton: boolean;
  supports: Record<string, unknown>;
  defaultFields: Record<string, unknown>;
  meta: Record<string, unknown>;
  createdAt: string;
  updatedAt: string;
  taxonomies: ContentTypeTaxonomy[];
}

export const CONTENT_TYPES_QUERY_KEY = ['content-types-list'];

/** Plural label shown in menus, with the type name as fallback. */
export function pluralLabelOf(type: ContentType): string {
  return type.pluralLabel?.trim() || type.name;
}

/** Singular label shown on "New <label>" actions, with the type name as fallback. */
export function singularLabelOf(type: ContentType): string {
  return type.singularLabel?.trim() || type.name;
}

/**
 * List every content type with the taxonomies attached to it.
 * The sidebar, the content listing and the editor share this query.
 */
export function useContentTypes() {
  return useQuery({
    queryKey: CONTENT_TYPES_QUERY_KEY,
    queryFn: async () => {
      const response = await api.get('/api/v1/content/types/list');
      const list = (response.data.data ?? []) as ContentType[];
      return list.map((type) => ({ ...type, taxonomies: type.taxonomies ?? [] }));
    },
    staleTime: 1000 * 60 * 5,
  });
}

/** Resolve one type by id or slug from the shared list. */
export function useContentType(identifier?: string) {
  const query = useContentTypes();
  const type = identifier
    ? query.data?.find((candidate) => candidate.id === identifier || candidate.slug === identifier)
    : undefined;
  return { ...query, type };
}

/** Resolve one type by id via dedicated API call. Primary source in edit mode. */
export function useContentTypeById(id?: string) {
  return useQuery({
    queryKey: ['content-type', id],
    queryFn: async () => {
      const response = await api.get(`/api/v1/content/types/${id}`);
      const data = (response.data.data ?? response.data) as ContentType;
      return { ...data, taxonomies: data.taxonomies ?? [] };
    },
    enabled: Boolean(id),
    staleTime: 1000 * 60 * 5,
  });
}
