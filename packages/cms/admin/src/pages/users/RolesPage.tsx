import { useState } from 'react';
import { Plus, Search, MoreHorizontal, Edit, Trash2, Shield, Key } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Checkbox } from '@/components/ui/checkbox';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription, SheetFooter } from '@/components/ui/sheet';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { useToast } from '@/hooks/useToast';
import { useConfirm } from '@/hooks/useConfirm';
import { useTranslation } from '@/hooks/useTranslation';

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
      // The endpoint answers `{ data, pagination }`.
      return (response.data?.data && response.data?.pagination
        ? response.data
        : { data: [], pagination: { page: 1, limit: 20, total: 0, totalPages: 0 } }) as RoleListResponse;
    },
  });

  const { data: permissionsData } = useQuery({
    queryKey: ['permissions'],
    queryFn: async () => {
      const response = await api.get('/api/v1/users/permissions/list');
      // The endpoint answers `{ data: Permission[] }`.
      const payload = response.data?.data ?? response.data;
      return (Array.isArray(payload) ? payload : []) as Permission[];
    },
  });

  const createMutation = useMutation({
    mutationFn: (data: { name: string; slug: string; description?: string; permissionIds?: string[] }) =>
      api.post('/api/v1/users/roles', data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['roles'] });
      toast.success(t('cms.roles.created'));
    },
    onError: () => toast.error(t('cms.roles.failedToCreate')),
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, data }: { id: string; data: Partial<Role> & { permissionIds?: string[] } }) =>
      api.put(`/api/v1/users/roles/${id}`, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['roles'] });
      toast.success(t('cms.roles.updated'));
    },
    onError: () => toast.error(t('cms.roles.failedToUpdate')),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => api.delete(`/api/v1/users/roles/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['roles'] });
      toast.success(t('cms.roles.deleted'));
    },
    onError: () => toast.error(t('cms.roles.failedToDelete')),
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
      permissionIds: (role.permissions ?? []).map((permission) => permission.id),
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

  const groupedPermissions = (Array.isArray(permissionsData) ? permissionsData : []).reduce((acc, perm) => {
    if (!acc[perm.resource]) acc[perm.resource] = [];
    acc[perm.resource].push(perm);
    return acc;
  }, {} as Record<string, Permission[]>);

  return (
    <div className="container mx-auto px-4 py-6">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-3xl font-bold">{t('cms.roles.title')}</h1>
          <p className="text-muted-foreground">{t('cms.roles.description')}</p>
        </div>
        <Button onClick={openCreate} className="btn btn-primary">
          <Plus className="h-4 w-4 mr-2" />
          {t('cms.roles.addNew')}
        </Button>
      </div>

      <div className="relative max-w-sm mb-4">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        <Input
          placeholder={t('cms.roles.searchPlaceholder')}
          value={search}
          onChange={(e) => { setSearch(e.target.value); setPage(1); }}
          className="pl-10"
        />
      </div>

      {/* Create Role Sheet */}
      <Sheet open={showCreate} onOpenChange={(open) => { if (!open) closeForm(); }}>
        <SheetContent className="w-full max-w-2xl">
          <SheetHeader>
            <SheetTitle>{editingRole ? t('cms.roles.editRole') : t('cms.roles.createRole')}</SheetTitle>
            <SheetDescription>{editingRole ? t('cms.roles.editDescription') : t('cms.roles.createDescription')}</SheetDescription>
          </SheetHeader>
          <form onSubmit={handleSubmit} className="space-y-6">
            <div>
              <label className="block text-sm font-medium mb-1">{t('cms.common.name')}</label>
              <Input
                value={formData.name}
                onChange={e => setFormData(prev => ({ ...prev, name: e.target.value }))}
                placeholder={t('cms.roles.exampleEditor')}
                required
              />
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">{t('cms.common.slug')}</label>
              <Input
                value={formData.slug}
                onChange={e => setFormData(prev => ({ ...prev, slug: e.target.value }))}
                placeholder={t('cms.roles.exampleEditorLower')}
                required
              />
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">{t('cms.roles.description')}</label>
              <Input
                value={formData.description}
                onChange={e => setFormData(prev => ({ ...prev, description: e.target.value }))}
                placeholder={t('cms.roles.description')}
              />
            </div>
            <div>
              <label className="block text-sm font-medium mb-2">{t('cms.roles.permissions')}</label>
              <div className="space-y-4 max-h-[calc(100vh-300px)] overflow-y-auto border rounded-lg p-4">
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
            <SheetFooter>
              <Button type="button" variant="outline" onClick={closeForm}>{t('cms.common.cancel')}</Button>
              <Button type="submit" disabled={createMutation.isPending || updateMutation.isPending}>
                {createMutation.isPending || updateMutation.isPending
                  ? t('cms.common.saving')
                  : editingRole
                    ? t('cms.roles.saveChanges')
                    : t('cms.roles.createRole')}
              </Button>
            </SheetFooter>
          </form>
        </SheetContent>
      </Sheet>

      {/* Roles Table */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Shield className="h-5 w-5" />
            {t('roles.titleWithCount', { count: rolesData?.pagination?.total || 0 })}
          </CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          {rolesLoading ? (
            <div className="p-8 text-center">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto" />
              <p className="mt-4 text-muted-foreground">{t('cms.common.loading')}</p>
            </div>
          ) : (
            <>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>{t('cms.common.name')}</TableHead>
                    <TableHead>{t('cms.common.slug')}</TableHead>
                    <TableHead>{t('cms.roles.columnDescription')}</TableHead>
                    <TableHead>{t('cms.roles.system')}</TableHead>
                    <TableHead>{t('cms.roles.permissions')}</TableHead>
                    <TableHead className="w-[140px]">{t('cms.common.actions')}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {rolesData?.data.map(role => (
                    <TableRow key={role.id}>
                      <TableCell className="font-medium">{role.name}</TableCell>
                      <TableCell><code>{role.slug}</code></TableCell>
                      <TableCell className="text-muted-foreground max-w-[200px] truncate">{role.description || '—'}</TableCell>
                      <TableCell>
                        {role.isSystem && <Badge variant="secondary">{t('cms.roles.system')}</Badge>}
                      </TableCell>
                      <TableCell>
                        <span className="text-sm text-muted-foreground">{t('roles.permissionsCount', { count: (role.permissions ?? []).length })}</span>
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
                              {t('cms.common.edit')}
                            </DropdownMenuItem>
                            {!role.isSystem && (
                              <DropdownMenuItem onClick={() => confirm({
                                title: t('cms.roles.deleteConfirmTitle'),
                                description: `Are you sure you want to delete "${role.name}"?`,
                                variant: 'destructive',
                                onConfirm: () => deleteMutation.mutate(role.id),
                              })} className="text-destructive">
                                <Trash2 className="h-4 w-4 mr-2" />
                                {t('cms.common.delete')}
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
                    {t('pagination.showing', { from: (page - 1) * 20 + 1, to: Math.min(page * 20, rolesData.pagination.total), total: rolesData.pagination.total })} {t('cms.roles.roles')}
                  </p>
                  <div className="flex gap-2">
                    <Button variant="outline" size="sm" onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page === 1}>
                      {t('cms.common.previous')}
                    </Button>
                    <Button variant="outline" size="sm" onClick={() => setPage(p => Math.min(rolesData!.pagination.totalPages, p + 1))} disabled={page === rolesData.pagination.totalPages}>
                      {t('cms.common.next')}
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
            {t('cms.roles.permissionsReference')}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t('cms.roles.resource')}</TableHead>
                  <TableHead>{t('cms.roles.action')}</TableHead>
                  <TableHead>{t('cms.roles.columnDescription')}</TableHead>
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
