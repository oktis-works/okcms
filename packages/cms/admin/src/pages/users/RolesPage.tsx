import { useState } from 'react';
import { Plus, Search, MoreHorizontal, Edit, Trash2, Shield, Key } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Checkbox } from '@/components/ui/checkbox';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { useToast } from '@/hooks/useToast';
import { useConfirm } from '@/hooks/useConfirm';
import { useTranslation } from '@/hooks/useTranslation';

import { tr } from '@/lib/translate';
interface Role {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  isSystem: boolean;
  createdAt: string;
  permissions: Array<{ id: string; resource: string; action: string }>;
}

interface RoleListResponse {
  data: Role[];
  pagination: { page: number; limit: number; total: number; totalPages: number };
}

interface Permission {
  id: string;
  name: string;
  slug: string;
  resource: string;
  action: string;
}

export function RolesPage() {
  const { t } = useTranslation();
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const { confirm } = useConfirm();

  const { data: rolesData, isLoading: rolesLoading } = useQuery({
    queryKey: ['roles', page, search],
    queryFn: async () => {
      const params = new URLSearchParams({ page: page.toString(), limit: '20' });
      if (search) params.append('search', search);
      const response = await api.get(`/api/v1/users/roles/list?${params}`);
      return response.data as RoleListResponse;
    },
  });

  const { data: permissionsData } = useQuery({
    queryKey: ['permissions'],
    queryFn: async () => {
      const response = await api.get('/api/v1/users/permissions/list');
      return response.data as Permission[];
    },
  });

  const createMutation = useMutation({
    mutationFn: (data: { name: string; slug: string; description?: string; permissionIds?: string[] }) =>
      api.post('/api/v1/users/roles', data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['roles'] });
      toast.success(tr('Role criado'));
    },
    onError: () => toast.error(tr('Failed to create papel')),
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, data }: { id: string; data: Partial<Role> & { permissionIds?: string[] } }) =>
      api.put(`/api/v1/users/roles/${id}`, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['roles'] });
      toast.success(tr('Role atualizado'));
    },
    onError: () => toast.error(tr('Failed to update papel')),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => api.delete(`/api/v1/users/roles/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['roles'] });
      toast.success(tr('Role deleted'));
    },
    onError: () => toast.error(tr('Failed to delete papel')),
  });

  const [showCreate, setShowCreate] = useState(false);
  const [editingRole, setEditingRole] = useState<Role | null>(null);
  const [formData, setFormData] = useState({
    name: '',
    slug: '',
    description: '',
    permissionIds: [] as string[],
  });

  const openCreate = () => {
    setEditingRole(null);
    setFormData({ name: '', slug: '', description: '', permissionIds: [] });
    setShowCreate(true);
  };

  const openEdit = (role: Role) => {
    setEditingRole(role);
    setFormData({
      name: role.name,
      slug: role.slug,
      description: role.description ?? '',
      permissionIds: role.permissions.map((permission) => permission.id),
    });
    setShowCreate(true);
  };

  const closeForm = () => {
    setShowCreate(false);
    setEditingRole(null);
    setFormData({ name: '', slug: '', description: '', permissionIds: [] });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.name || !formData.slug) return;

    const payload = {
      name: formData.name,
      slug: formData.slug,
      description: formData.description || undefined,
      permissionIds: formData.permissionIds,
    };

    if (editingRole) {
      updateMutation.mutate({ id: editingRole.id, data: payload }, { onSuccess: () => closeForm() });
    } else {
      createMutation.mutate(payload, { onSuccess: () => closeForm() });
    }
  };

  const groupedPermissions = permissionsData?.reduce((acc, perm) => {
    if (!acc[perm.resource]) acc[perm.resource] = [];
    acc[perm.resource].push(perm);
    return acc;
  }, {} as Record<string, Permission[]>) || {};

  return (
    <div className="container mx-auto px-4 py-6">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-3xl font-bold">{tr('Roles e Permissions')}</h1>
          <p className="text-muted-foreground">{tr('Manage roles and access control')}</p>
        </div>
        <Button onClick={openCreate} className="btn btn-primary">
          <Plus className="h-4 w-4 mr-2" />
          {tr('New Role')}
        </Button>
      </div>

      <div className="relative max-w-sm mb-4">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        <Input
          placeholder={tr('Search roles...')}
          value={search}
          onChange={(e) => { setSearch(e.target.value); setPage(1); }}
          className="pl-10"
        />
      </div>

      {/* Create Role Modal */}
      <Dialog open={showCreate} onOpenChange={(open) => { if (!open) closeForm(); }}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>{editingRole ? 'Edit Role' : 'Create New Role'}</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSubmit} className="space-y-6">
              <div>
                <label className="block text-sm font-medium mb-1">{tr('Name *')}</label>
                <Input
                  value={formData.name}
                  onChange={e => setFormData(prev => ({ ...prev, name: e.target.value }))}
                  placeholder={tr('Ex: Editor')}
                  required
                />
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">{tr('Slug *')}</label>
                <Input
                  value={formData.slug}
                  onChange={e => setFormData(prev => ({ ...prev, slug: e.target.value }))}
                  placeholder={tr('ex: editor')}
                  required
                />
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">Description</label>
                <Input
                  value={formData.description}
                  onChange={e => setFormData(prev => ({ ...prev, description: e.target.value }))}
                  placeholder={tr('Description do papel')}
                />
              </div>
              <div>
                <label className="block text-sm font-medium mb-2">Permissions</label>
                <div className="space-y-4 max-h-96 overflow-y-auto border rounded-lg p-4">
                  {Object.entries(groupedPermissions).map(([resource, perms]) => (
                    <div key={resource} className="border-b pb-4 last:border-0">
                      <h4 className="font-medium text-sm mb-2 capitalize">{resource}</h4>
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                        {perms.map(perm => (
                          <label key={perm.id} className="flex items-center gap-2 text-sm cursor-pointer">
                            <Checkbox
                              checked={formData.permissionIds.includes(perm.id)}
                              onCheckedChange={(checked) => setFormData(prev => ({
                                ...prev,
                                permissionIds: checked
                                  ? [...prev.permissionIds, perm.id]
                                  : prev.permissionIds.filter(id => id !== perm.id)
                              }))}
                            />
                            <span className="capitalize">{perm.action}</span>
                          </label>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-4 border-t">
                <Button type="button" variant="outline" onClick={closeForm}>{t('common.cancel')}</Button>
                <Button type="submit" disabled={createMutation.isPending || updateMutation.isPending}>
                  {createMutation.isPending || updateMutation.isPending
                    ? 'Saving...'
                    : editingRole
                      ? 'Save changes'
                      : 'Create Role'}
                </Button>
              </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Roles Table */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Shield className="h-5 w-5" />
            Roles ({rolesData?.pagination.total || 0})
          </CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          {rolesLoading ? (
            <div className="p-8 text-center">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto" />
              <p className="mt-4 text-muted-foreground">{t('common.loading')}</p>
            </div>
          ) : (
            <>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Name</TableHead>
                    <TableHead>Slug</TableHead>
                    <TableHead>Description</TableHead>
                    <TableHead>Sistema</TableHead>
                    <TableHead>Permissions</TableHead>
                    <TableHead className="w-[140px]">{t('common.actions')}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {rolesData?.data.map(role => (
                    <TableRow key={role.id}>
                      <TableCell className="font-medium">{role.name}</TableCell>
                      <TableCell><code>{role.slug}</code></TableCell>
                      <TableCell className="text-muted-foreground max-w-[200px] truncate">{role.description || '—'}</TableCell>
                      <TableCell>
                        {role.isSystem && <Badge variant="secondary">Sistema</Badge>}
                      </TableCell>
                      <TableCell>
                        <span className="text-sm text-muted-foreground">{role.permissions.length} permissions</span>
                      </TableCell>
                      <TableCell>
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="ghost" className="h-8 w-8 p-0">
                              <MoreHorizontal className="h-4 w-4" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuItem onClick={() => openEdit(role)}>
                              <Edit className="h-4 w-4 mr-2" />
                              {t('common.edit')}
                            </DropdownMenuItem>
                            {!role.isSystem && (
                              <DropdownMenuItem onClick={() => confirm({
                                title: 'Delete papel',
                                description: `Are you sure you want to delete "${role.name}"?`,
                                variant: 'destructive',
                                onConfirm: () => deleteMutation.mutate(role.id),
                              })} className="text-destructive">
                                <Trash2 className="h-4 w-4 mr-2" />
                                {t('common.delete')}
                              </DropdownMenuItem>
                            )}
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>

              {/* Pagination */}
              {rolesData && rolesData.pagination.totalPages > 1 && (
                <div className="flex items-center justify-between p-4 border-t">
                  <p className="text-sm text-muted-foreground">
                    Showing {(page - 1) * 20 + 1} a {Math.min(page * 20, rolesData.pagination.total)} de {rolesData.pagination.total}
                  </p>
                  <div className="flex gap-2">
                    <Button variant="outline" size="sm" onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page === 1}>
                      {t('common.previous')}
                    </Button>
                    <Button variant="outline" size="sm" onClick={() => setPage(p => Math.min(rolesData!.pagination.totalPages, p + 1))} disabled={page === rolesData.pagination.totalPages}>
                      {t('common.next')}
                    </Button>
                  </div>
                </div>
              )}
            </>
          )}
        </CardContent>
      </Card>

      {/* Permissions Reference */}
      <Card className="mt-6">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Key className="h-5 w-5" />
            {tr('Permissions reference')}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Recurso</TableHead>
                  <TableHead>Action</TableHead>
                  <TableHead>Description</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {permissionsData?.map(perm => (
                  <TableRow key={perm.id}>
                    <TableCell><code>{perm.resource}</code></TableCell>
                    <TableCell><Badge variant="secondary">{perm.action}</Badge></TableCell>
                    <TableCell className="text-muted-foreground">{perm.name}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}