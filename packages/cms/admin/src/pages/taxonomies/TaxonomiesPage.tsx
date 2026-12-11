import { useState } from 'react';
import { Plus, Search, MoreHorizontal, Edit, Trash2, Tag, ChevronRight, ChevronDown, Copy, Link as LinkIcon } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { useToast } from '@/hooks/useToast';
import { useConfirm } from '@/hooks/useConfirm';

interface Taxonomy {
  id: string;
  name: string;
  slug: string;
  hierarchical: boolean;
  labels: Record<string, unknown>;
  meta: Record<string, unknown>;
  createdAt: string;
  updatedAt: string;
  _count?: { terms: number };
}

interface TaxonomyListResponse {
  data: Taxonomy[];
  pagination: { page: number; limit: number; total: number; totalPages: number };
}

interface Term {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  parentId: string | null;
  sortOrder: number;
  meta: Record<string, unknown>;
  createdAt: string;
  updatedAt: string;
  children?: Term[];
  _count?: { content: number };
}

export function TaxonomiesPage() {
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [selectedTaxonomy, setSelectedTaxonomy] = useState<string | null>(null);
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const { confirm } = useConfirm();

  const { data: taxonomiesData, isLoading: taxonomiesLoading } = useQuery({
    queryKey: ['taxonomies', page, search],
    queryFn: async () => {
      const params = new URLSearchParams({ page: page.toString(), limit: '20' });
      if (search) params.append('search', search);
      const response = await api.get(`/api/v1/taxonomies?${params}`);
      return response.data as TaxonomyListResponse;
    },
  });

  const { data: termsData } = useQuery({
    queryKey: ['terms', selectedTaxonomy],
    queryFn: async () => {
      if (!selectedTaxonomy) return { data: [] };
      const response = await api.get(`/api/v1/taxonomies/${selectedTaxonomy}/terms`);
      return response.data as { data: Term[] };
    },
    enabled: !!selectedTaxonomy,
  });

  const createTaxonomyMutation = useMutation({
    mutationFn: (data: { name: string; slug: string; hierarchical: boolean }) => api.post('/api/v1/taxonomies', data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['taxonomies'] });
      toast.success('Taxonomia criada');
    },
    onError: () => toast.error('Erro ao criar'),
  });

  const createTermMutation = useMutation({
    mutationFn: (data: { taxonomyId: string; name: string; slug: string; parentId?: string }) => api.post(`/api/v1/taxonomies/${data.taxonomyId}/terms`, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['terms', selectedTaxonomy] });
      toast.success('Termo criado');
    },
    onError: () => toast.error('Erro ao criar termo'),
  });

  const deleteTaxonomyMutation = useMutation({
    mutationFn: (id: string) => api.delete(`/api/v1/taxonomies/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['taxonomies'] });
      setSelectedTaxonomy(null);
      toast.success('Taxonomia excluída');
    },
    onError: () => toast.error('Erro ao excluir'),
  });

  const deleteTermMutation = useMutation({
    mutationFn: (id: string) => api.delete(`/api/v1/taxonomies/terms/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['terms', selectedTaxonomy] });
      toast.success('Termo excluído');
    },
    onError: () => toast.error('Erro ao excluir termo'),
  });

  const [showCreateTaxonomy, setShowCreateTaxonomy] = useState(false);
  const [showCreateTerm, setShowCreateTerm] = useState(false);
  const [taxonomyForm, setTaxonomyForm] = useState({ name: '', slug: '', hierarchical: false });
  const [termForm, setTermForm] = useState({ name: '', slug: '', parentId: '' });

  const handleTaxonomySubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (taxonomyForm.name && taxonomyForm.slug) {
      createTaxonomyMutation.mutate(taxonomyForm);
      setShowCreateTaxonomy(false);
      setTaxonomyForm({ name: '', slug: '', hierarchical: false });
    }
  };

  const handleTermSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (termForm.name && termForm.slug && selectedTaxonomy) {
      createTermMutation.mutate({ ...termForm, taxonomyId: selectedTaxonomy });
      setShowCreateTerm(false);
      setTermForm({ name: '', slug: '', parentId: '' });
    }
  };

  return (
    <div className="container mx-auto px-4 py-6">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-3xl font-bold">Taxonomias</h1>
          <p className="text-muted-foreground">Categorias, tags e taxonomias personalizadas</p>
        </div>
        <div className="flex items-center gap-2">
          <Button onClick={() => setShowCreateTaxonomy(true)} className="btn btn-primary">
            <Plus className="h-4 w-4 mr-2" />
            Nova Taxonomia
          </Button>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-4">
        {/* Taxonomies List */}
        <Card className="lg:col-span-1">
          <CardHeader>
            <CardTitle className="flex items-center justify-between">
              <Tag className="h-5 w-5" />
              Taxonomias ({taxonomiesData?.pagination.total || 0})
              <Button variant="ghost" size="icon" onClick={() => setShowCreateTaxonomy(true)}>
                <Plus className="h-4 w-4" />
              </Button>
            </CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            <div className="p-4 border-b">
              <Input
                placeholder="Buscar..."
                value={search}
                onChange={e => { setSearch(e.target.value); setPage(1); }}
                className="mb-4"
              />
            </div>
            <div className="divide-y">
              {taxonomiesLoading ? (
                Array.from({ length: 5 }).map((_, i) => (
                  <div key={i} className="p-4 animate-pulse">
                    <div className="h-5 bg-muted rounded w-1/3" />
                    <div className="h-4 bg-muted rounded w-1/4 mt-2" />
                  </div>
                ))
              ) : taxonomiesData?.data.map(tax => (
                <button
                  key={tax.id}
                  onClick={() => setSelectedTaxonomy(tax.id)}
                  className={`w-full p-4 text-left transition-colors ${
                    selectedTaxonomy === tax.id ? 'bg-primary/5 border-l-2 border-primary' : 'hover:bg-accent'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="font-medium">{tax.name}</p>
                      <p className="text-sm text-muted-foreground">{tax.slug}</p>
                    </div>
                    <Badge variant="secondary">{tax._count?.terms || 0} termos</Badge>
                  </div>
                </button>
              ))}
            </div>
          </CardContent>
        </Card>

        {/* Terms List */}
        {selectedTaxonomy && (
          <Card className="lg:col-span-3">
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle className="flex items-center gap-2">
                  <Tag className="h-5 w-5" />
                  Termos
                </CardTitle>
                <Button onClick={() => setShowCreateTerm(true)}>
                  <Plus className="h-4 w-4 mr-2" />
                  Novo Termo
                </Button>
              </div>
            </CardHeader>
            <CardContent>
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead>
                    <tr className="border-b border-border">
                      <th className="text-left p-4 font-medium text-muted-foreground">Nome</th>
                      <th className="text-left p-4 font-medium text-muted-foreground">Slug</th>
                      <th className="text-left p-4 font-medium text-muted-foreground hidden md:table-cell">Pai</th>
                      <th className="text-left p-4 font-medium text-muted-foreground hidden lg:table-cell">Conteúdos</th>
                      <th className="text-right p-4 font-medium text-muted-foreground w-[120px]">Ações</th>
                    </tr>
                  </thead>
                  <tbody>
                    {termsData?.data.map(term => (
                      <TermRow key={term.id} term={term} terms={termsData.data} />
                    ))}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}

function TermRow({ term, terms }: { term: Term; terms: Term[] }) {
  const parent = term.parentId ? terms.find(t => t.id === term.parentId) : null;
  
  return (
    <tr className="border-b border-border/50 hover:bg-accent/50 transition-colors">
      <td className="p-4">
        <div className="font-medium">{term.name}</div>
        <div className="text-sm text-muted-foreground">{term.slug}</div>
      </td>
      <td className="p-4"><code className="text-sm">{term.slug}</code></td>
      <td className="p-4 hidden md:table-cell">
        {parent ? (
          <span className="text-sm text-muted-foreground">{parent.name}</span>
        ) : (
          <span className="text-sm text-muted-foreground">—</span>
        )}
      </td>
      <td className="p-4 hidden lg:table-cell">
        <Badge variant="secondary">{term._count?.content || 0}</Badge>
      </td>
      <td className="p-4 text-right">
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" className="h-8 w-8 p-0">
              <MoreHorizontal className="h-4 w-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem asChild>
              <Link to={`/taxonomies/terms/edit/${term.id}`}>
                <Edit className="h-4 w-4 mr-2" />
                Editar
              </Link>
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => { if (confirm('Excluir este termo?')) { /* delete */ } }} className="text-destructive">
              <Trash2 className="h-4 w-4 mr-2" />
              Excluir
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </td>
    </tr>
  );
}