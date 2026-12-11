import { useState } from 'react';
import { Plus, Search, MoreHorizontal, Edit, Trash2, Copy, Eye, Database, Tag, Layers, Palette, Settings, ChevronDown, ChevronUp } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { useToast } from '@/hooks/useToast';
import { useConfirm } from '@/hooks/useConfirm';

interface FieldGroup {
  id: string;
  name: string;
  slug: string;
  key: string;
  position: 'normal' | 'side' | 'after_title';
  style: 'standard' | 'seamless' | 'grouped';
  active: boolean;
  locationRules: Array<Array<{ param: string; operator: string; value: string }>>;
  fields: Array<{
    fieldKey: string;
    fieldName: string;
    fieldType: string;
    label: string;
    required: boolean;
  }>;
  createdAt: string;
  updatedAt: string;
}

interface FieldGroupListResponse {
  data: FieldGroup[];
  pagination: { page: number; limit: number; total: number; totalPages: number };
}

interface FieldType {
  type: string;
  label: string;
  category: string;
  icon: string;
}

export function FieldGroupsPage() {
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [activeFilter, setActiveFilter] = useState<'all' | 'active' | 'inactive'>('all');
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const { confirm } = useConfirm();

  const { data, isLoading } = useQuery({
    queryKey: ['field-groups', page, search, activeFilter],
    queryFn: async () => {
      const params = new URLSearchParams({ page: page.toString(), limit: '20' });
      if (search) params.append('search', search);
      if (activeFilter !== 'all') params.append('active', activeFilter === 'active' ? 'true' : 'false');
      const response = await api.get(`/api/v1/field-groups?${params}`);
      return response.data as FieldGroupListResponse;
    },
  });

  const { data: fieldTypesData } = useQuery({
    queryKey: ['field-types'],
    queryFn: async () => {
      const response = await api.get('/api/v1/field-groups/types/list');
      return response.data as { data: FieldType[]; grouped: Record<string, FieldType[]> };
    },
  });

  const createMutation = useMutation({
    mutationFn: (data: Partial<FieldGroup>) => api.post('/api/v1/field-groups', data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['field-groups'] });
      toast.success('Grupo de campos criado');
    },
    onError: () => toast.error('Erro ao criar'),
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, data }: { id: string; data: Partial<FieldGroup> }) => api.put(`/api/v1/field-groups/${id}`, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['field-groups'] });
      toast.success('Grupo atualizado');
    },
    onError: () => toast.error('Erro ao atualizar'),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => api.delete(`/api/v1/field-groups/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['field-groups'] });
      toast.success('Grupo excluído');
    },
    onError: () => toast.error('Erro ao excluir'),
  });

  const [showCreate, setShowCreate] = useState(false);
  const [editingGroup, setEditingGroup] = useState<FieldGroup | null>(null);
  const [formData, setFormData] = useState<{
    name: string;
    slug: string;
    key: string;
    position: FieldGroup['position'];
    style: FieldGroup['style'];
    active: boolean;
    locationRules: FieldGroup['locationRules'];
    fields: FieldGroup['fields'];
  }>({
    name: '',
    slug: '',
    key: '',
    position: 'normal' as const,
    style: 'standard' as const,
    active: true,
    locationRules: [] as Array<Array<{ param: string; operator: string; value: string }>>,
    fields: [] as Array<{
      fieldKey: string;
      fieldName: string;
      fieldType: string;
      label: string;
      required: boolean;
    }>,
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.name || !formData.slug || !formData.key) return;
    
    if (editingGroup) {
      updateMutation.mutate({ id: editingGroup.id, data: formData });
    } else {
      createMutation.mutate(formData);
    }
    setShowCreate(false);
    setEditingGroup(null);
    resetForm();
  };

  const resetForm = () => {
    setFormData({
      name: '',
      slug: '',
      key: '',
      position: 'normal',
      style: 'standard',
      active: true,
      locationRules: [],
      fields: [],
    });
  };

  const startEdit = (group: FieldGroup) => {
    setEditingGroup(group);
    setFormData({
      name: group.name,
      slug: group.slug,
      key: group.key,
      position: group.position,
      style: group.style,
      active: group.active,
      locationRules: group.locationRules,
      fields: group.fields,
    });
    setShowCreate(true);
  };

  return (
    <div className="container mx-auto px-4 py-6">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-3xl font-bold">Grupos de Campos</h1>
          <p className="text-muted-foreground">Gerencie grupos de campos personalizados com regras de localização</p>
        </div>
        <Button onClick={() => { setEditingGroup(null); resetForm(); setShowCreate(true); }} className="btn btn-primary">
          <Plus className="h-4 w-4 mr-2" />
          Novo Grupo
        </Button>
      </div>

      {/* Filters */}
      <Card className="mb-6">
        <CardContent className="pt-4">
          <div className="flex flex-wrap gap-4">
            <div className="relative flex-1 min-w-[250px]">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Buscar grupos..."
                value={search}
                onChange={(e) => { setSearch(e.target.value); setPage(1); }}
                onKeyDown={(e) => e.key === 'Enter' && setPage(1)}
                className="pl-10"
              />
            </div>
            <Select value={activeFilter} onValueChange={(value) => setActiveFilter(value as 'all' | 'active' | 'inactive')}>
              <SelectTrigger className="w-[160px]">
                <SelectValue placeholder="Status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todos</SelectItem>
                <SelectItem value="active">Ativos</SelectItem>
                <SelectItem value="inactive">Inativos</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      {/* Field Groups List */}
      <Card>
        <CardContent className="p-0">
          {isLoading ? (
            <div className="p-8 text-center">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto" />
              <p className="mt-4 text-muted-foreground">Carregando...</p>
            </div>
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead>
                    <tr className="border-b border-border">
                      <th className="text-left p-4 font-medium text-muted-foreground">Grupo</th>
                      <th className="text-left p-4 font-medium text-muted-foreground hidden md:table-cell">Chave</th>
                      <th className="text-left p-4 font-medium text-muted-foreground hidden lg:table-cell">Posição</th>
                      <th className="text-left p-4 font-medium text-muted-foreground hidden lg:table-cell">Campos</th>
                      <th className="text-left p-4 font-medium text-muted-foreground hidden xl:table-cell">Regras</th>
                      <th className="text-left p-4 font-medium text-muted-foreground">Status</th>
                      <th className="text-right p-4 font-medium text-muted-foreground w-[140px]">Ações</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data?.data.map(group => (
                      <tr key={group.id} className="border-b border-border/50 hover:bg-accent/50 transition-colors">
                        <td className="p-4">
                          <div className="font-medium">{group.name}</div>
                          <div className="text-sm text-muted-foreground">{group.slug}</div>
                        </td>
                        <td className="p-4 hidden md:table-cell"><code>{group.key}</code></td>
                        <td className="p-4 hidden lg:table-cell">
                          <Badge variant="secondary">{group.position}</Badge>
                        </td>
                        <td className="p-4 hidden lg:table-cell">
                          <span className="text-sm text-muted-foreground">{group.fields.length} campos</span>
                        </td>
                        <td className="p-4 hidden xl:table-cell">
                          <span className="text-sm text-muted-foreground">{group.locationRules.length} grupo(s) de regras</span>
                        </td>
                        <td className="p-4">
                          <Badge variant={group.active ? 'default' : 'secondary'}>
                            {group.active ? 'Ativo' : 'Inativo'}
                          </Badge>
                        </td>
                        <td className="p-4 text-right">
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <Button variant="ghost" className="h-8 w-8 p-0">
                                <MoreHorizontal className="h-4 w-4" />
                              </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end">
                              <DropdownMenuItem onClick={() => startEdit(group)}>
                                <Edit className="h-4 w-4 mr-2" />
                                Editar
                              </DropdownMenuItem>
                              <DropdownMenuItem onClick={() => { /* preview */ }}>
                                <Eye className="h-4 w-4 mr-2" />
                                Visualizar Campos
                              </DropdownMenuItem>
                              <DropdownMenuItem onClick={() => { /* duplicate */ }}>
                                <Copy className="h-4 w-4 mr-2" />
                                Duplicar
                              </DropdownMenuItem>
                              <DropdownMenuItem onClick={() => confirm({
                                title: 'Excluir grupo',
                                description: `Tem certeza que deseja excluir "${group.name}"?`,
                                variant: 'destructive',
                                onConfirm: () => deleteMutation.mutate(group.id),
                              })} className="text-destructive">
                                <Trash2 className="h-4 w-4 mr-2" />
                                Excluir
                              </DropdownMenuItem>
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>

                {/* Pagination */}
                {data && data.pagination.totalPages > 1 && (
                  <div className="flex items-center justify-between p-4 border-t">
                    <p className="text-sm text-muted-foreground">
                      Mostrando {(page - 1) * 20 + 1} a {Math.min(page * 20, data.pagination.total)} de {data.pagination.total}
                    </p>
                    <div className="flex gap-2">
                      <Button variant="outline" size="sm" onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page === 1}>
                        Anterior
                      </Button>
                      <Button variant="outline" size="sm" onClick={() => setPage(p => Math.min(data!.pagination.totalPages, p + 1))} disabled={page === data.pagination.totalPages}>
                        Próximo
                      </Button>
                    </div>
                  </div>
                )}
              </div>
            </>
          )}
        </CardContent>
      </Card>

      {/* Field Types Reference */}
      <Card className="mt-6">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Database className="h-5 w-5" />
            Tipos de Campo Disponíveis
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-border">
                  <th className="text-left p-4 font-medium text-muted-foreground">Categoria</th>
                  <th className="text-left p-4 font-medium text-muted-foreground">Tipo</th>
                  <th className="text-left p-4 font-medium text-muted-foreground">Label</th>
                  <th className="text-left p-4 font-medium text-muted-foreground">Ícone</th>
                </tr>
              </thead>
              <tbody>
                {Object.entries(fieldTypesData?.grouped || {}).flatMap(([category, types]) =>
                  types.map((type, i) => (
                    <tr key={type.type} className="border-b border-border/50">
                      <td className="p-4">{i === 0 ? <span className="font-medium capitalize">{category}</span> : ''}</td>
                      <td className="p-4"><code>{type.type}</code></td>
                      <td className="p-4">{type.label}</td>
                      <td className="p-4">
                        <span className="text-lg">{type.icon || '—'}</span>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}