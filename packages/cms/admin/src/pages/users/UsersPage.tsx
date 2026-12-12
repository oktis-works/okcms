import { useState } from 'react';
import { Plus, Search, MoreHorizontal, Edit, Trash2, Shield, User, Mail } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Checkbox } from '@/components/ui/checkbox';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { formatRelativeTime } from '@/lib/utils';
import { useToast } from '@/hooks/useToast';

import { useConfirm } from '@/hooks/useConfirm';
import { useTranslation } from '@/hooks/useTranslation';

import { tr } from '@/lib/translate';
interface User {
  id: string;
  email: string;
  name: string | null;
  avatarUrl: string | null;
  status: 'ACTIVE' | 'INACTIVE';
  locale: string;
  timezone: string;
  lastLoginAt: string | null;
  createdAt: string;
  roles: Array<{ id: string; name: string; slug: string }>;
}

interface UserListResponse {
  data: User[];
  pagination: { page: number; limit: number; total: number; totalPages: number };
}

interface Role {
  id: string;
  name: string;
  slug: string;
}

export function UsersPage() {
  const { t } = useTranslation();
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const { confirm } = useConfirm();

  const { data, isLoading } = useQuery({
    queryKey: ['users', page, search, status],
    queryFn: async () => {
      const params = new URLSearchParams({ page: page.toString(), limit: '20' });
      if (search) params.append('search', search);
      if (status) params.append('status', status);
      const response = await api.get(`/api/v1/users?${params}`);
      return response.data as UserListResponse;
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => api.delete(`/api/v1/users/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['users'] });
      toast.success(tr('User deleted'));
    },
    onError: () => toast.error(tr('Failed to delete')),
  });

  const toggleStatusMutation = useMutation({
    mutationFn: ({ id, status }: { id: string; status: 'ACTIVE' | 'INACTIVE' }) =>
      api.put(`/api/v1/users/${id}`, { status }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['users'] });
      toast.success(tr('Status atualizado'));
    },
    onError: () => toast.error(tr('Failed to update status')),
  });

  const [showForm, setShowForm] = useState(false);
  const [editingUser, setEditingUser] = useState<User | null>(null);
  const [form, setForm] = useState({
    name: '',
    email: '',
    password: '',
    status: 'ACTIVE' as User['status'],
    roleIds: [] as string[],
  });

  const { data: availableRoles = [] } = useQuery<Role[]>({
    queryKey: ['roles-for-users'],
    enabled: showForm,
    queryFn: async () => {
      const response = await api.get('/api/v1/users/roles/list?limit=100');
      const payload = response.data;
      return (Array.isArray(payload) ? payload : payload.data ?? []) as Role[];
    },
  });

  const createUserMutation = useMutation({
    mutationFn: (payload: { email: string; password: string; name?: string; status: User['status']; roleIds: string[] }) =>
      api.post('/api/v1/users', payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['users'] });
      toast.success(tr('User criado'));
      closeForm();
    },
    onError: () => toast.error(tr('Failed to create user')),
  });

  const updateUserMutation = useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: { email: string; name?: string; status: User['status']; roleIds: string[] } }) =>
      api.put(`/api/v1/users/${id}`, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['users'] });
      toast.success(tr('User atualizado'));
      closeForm();
    },
    onError: () => toast.error(tr('Failed to update user')),
  });

  const openCreate = () => {
    setEditingUser(null);
    setForm({ name: '', email: '', password: '', status: 'ACTIVE', roleIds: [] });
    setShowForm(true);
  };

  const openEdit = (user: User) => {
    setEditingUser(user);
    setForm({
      name: user.name ?? '',
      email: user.email,
      password: '',
      status: user.status,
      roleIds: user.roles.map((role) => role.id),
    });
    setShowForm(true);
  };

  const closeForm = () => {
    setShowForm(false);
    setEditingUser(null);
  };

  const handleUserSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    if (!form.email) return;

    if (editingUser) {
      updateUserMutation.mutate({
        id: editingUser.id,
        payload: {
          email: form.email,
          name: form.name || undefined,
          status: form.status,
          roleIds: form.roleIds,
        },
      });
    } else {
      if (form.password.length < 8) {
        toast.error(tr('A senha deve ter pelo menos 8 caracteres'));
        return;
      }
      createUserMutation.mutate({
        email: form.email,
        password: form.password,
        name: form.name || undefined,
        status: form.status,
        roleIds: form.roleIds,
      });
    }
  };

  return (
    <div className="container mx-auto px-4 py-6">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-3xl font-bold">Users</h1>
          <p className="text-muted-foreground">{tr('Manage system users')}</p>
        </div>
        <Button onClick={openCreate} className="btn btn-primary">
          <Plus className="h-4 w-4 mr-2" />
          {tr('Add User')}
        </Button>
      </div>

      {/* Filters */}
      <Card className="mb-6">
        <CardContent className="pt-4">
          <div className="flex flex-wrap gap-4">
            <div className="relative flex-1 min-w-[250px]">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder={tr('Search users...')}
                value={search}
                onChange={(e) => { setSearch(e.target.value); setPage(1); }}
                onKeyDown={(e) => e.key === 'Enter' && setPage(1)}
                className="pl-10"
              />
            </div>
            <Select value={status} onValueChange={setStatus}>
              <SelectTrigger className="w-[180px]">
                <SelectValue placeholder={t('common.status')} />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="">{t('common.selectAll')}</SelectItem>
                <SelectItem value="ACTIVE">Active</SelectItem>
                <SelectItem value="INACTIVE">Inactive</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      {/* Users Table */}
      <Card>
        <CardContent className="p-0">
          {isLoading ? (
            <div className="p-8 text-center">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto" />
              <p className="mt-4 text-muted-foreground">{t('common.loading')}</p>
            </div>
          ) : (
            <>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-[50px]">{t('common.number')}</TableHead>
                    <TableHead>User</TableHead>
                    <TableHead>Email</TableHead>
                    <TableHead className="hidden md:table-cell">Roles</TableHead>
                    <TableHead>{t('common.status')}</TableHead>
                    <TableHead className="hidden lg:table-cell">{tr('Last login')}</TableHead>
                    <TableHead className="w-[140px]">{t('common.actions')}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {data?.data.map((user, index) => (
                    <TableRow key={user.id}>
                      <TableCell className="text-muted-foreground">
                        {(page - 1) * 20 + index + 1}
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-3">
                          {user.avatarUrl ? (
                            <img src={user.avatarUrl} alt="" className="h-8 w-8 rounded-full" />
                          ) : (
                            <div className="h-8 w-8 rounded-full bg-primary flex items-center justify-center text-primary-foreground text-sm font-medium">
                              {user.name?.[0]?.toUpperCase() || user.email[0].toUpperCase()}
                            </div>
                          )}
                          <div>
                            <p className="font-medium">{user.name || 'Sem nome'}</p>
                            <p className="text-xs text-muted-foreground">{user.locale} • {user.timezone}</p>
                          </div>
                        </div>
                      </TableCell>
                      <TableCell>{user.email}</TableCell>
                      <TableCell className="hidden md:table-cell">
                        <div className="flex flex-wrap gap-1">
                          {user.roles.map(role => (
                            <Badge key={role.id} variant="secondary">{role.name}</Badge>
                          ))}
                        </div>
                      </TableCell>
                      <TableCell>
                        <Badge className={user.status === 'ACTIVE' ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'}>
                          {user.status === 'ACTIVE' ? 'Active' : 'Inactive'}
                        </Badge>
                      </TableCell>
                      <TableCell className="hidden lg:table-cell text-muted-foreground">
                        {user.lastLoginAt ? formatRelativeTime(user.lastLoginAt) : 'Nunca'}
                      </TableCell>
                      <TableCell>
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="ghost" className="h-8 w-8 p-0">
                              <MoreHorizontal className="h-4 w-4" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuItem onClick={() => openEdit(user)}>
                              <Edit className="h-4 w-4 mr-2" />
                              {t('common.edit')}
                            </DropdownMenuItem>
                            <DropdownMenuItem asChild>
                              <a href="#" onClick={(e) => { e.preventDefault(); navigator.clipboard.writeText(user.email); toast.success(tr('Email copiado')); }}>
                                <Mail className="h-4 w-4 mr-2" />
                                {tr('Copy Email')}
                              </a>
                            </DropdownMenuItem>
                            <DropdownMenuItem onClick={() => toggleStatusMutation.mutate({ id: user.id, status: user.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE' })} disabled={toggleStatusMutation.isPending}>
                              <Shield className="h-4 w-4 mr-2" />
                              {user.status === 'ACTIVE' ? 'Desativar' : 'Ativar'}
                            </DropdownMenuItem>
                            <DropdownMenuItem onClick={() => confirm({
                              title: 'Delete user',
                              description: `Are you sure you want to delete "${user.name || user.email}"? This action cannot be undone.`,
                              variant: 'destructive',
                              onConfirm: () => deleteMutation.mutate(user.id),
                            })} className="text-destructive">
                              <Trash2 className="h-4 w-4 mr-2" />
                              {t('common.delete')}
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>

              {/* Pagination */}
              {data && data.pagination.totalPages > 1 && (
                <div className="flex items-center justify-between p-4 border-t">
                  <p className="text-sm text-muted-foreground">
                    Showing {(page - 1) * 20 + 1} a {Math.min(page * 20, data.pagination.total)} de {data.pagination.total} users
                  </p>
                  <div className="flex gap-2">
                    <Button variant="outline" size="sm" onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page === 1}>
                      {t('common.previous')}
                    </Button>
                    <Button variant="outline" size="sm" onClick={() => setPage(p => Math.min(data!.pagination.totalPages, p + 1))} disabled={page === data.pagination.totalPages}>
                      {t('common.next')}
                    </Button>
                  </div>
                </div>
              )}
            </>
          )}
        </CardContent>
      </Card>

      <Dialog open={showForm} onOpenChange={(open) => { if (!open) closeForm(); }}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>{editingUser ? 'Edit User' : 'New User'}</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleUserSubmit} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="user-name">Name</Label>
                <Input
                  id="user-name"
                  value={form.name}
                  onChange={(event) => setForm({ ...form, name: event.target.value })}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="user-email">{tr('Email *')}</Label>
                <Input
                  id="user-email"
                  type="email"
                  value={form.email}
                  onChange={(event) => setForm({ ...form, email: event.target.value })}
                  required
                />
              </div>
              {!editingUser && (
                <div className="space-y-2">
                  <Label htmlFor="user-password">{tr('Password *')}</Label>
                  <Input
                    id="user-password"
                    type="password"
                    value={form.password}
                    onChange={(event) => setForm({ ...form, password: event.target.value })}
                    minLength={8}
                    required
                  />
                </div>
              )}
              <div className="space-y-2">
                <Label>Status</Label>
                <Select
                  value={form.status}
                  onValueChange={(value) => setForm({ ...form, status: value as User['status'] })}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="ACTIVE">Active</SelectItem>
                    <SelectItem value="INACTIVE">Inactive</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Roles</Label>
                <div className="flex flex-wrap gap-3 border rounded-lg p-3">
                  {availableRoles.length === 0 ? (
                    <span className="text-sm text-muted-foreground">{tr('No role available')}</span>
                  ) : (
                    availableRoles.map((role) => (
                      <label key={role.id} className="flex items-center gap-2 text-sm cursor-pointer">
                        <Checkbox
                          checked={form.roleIds.includes(role.id)}
                          onCheckedChange={(checked) =>
                            setForm((prev) => ({
                              ...prev,
                              roleIds: checked
                                ? [...prev.roleIds, role.id]
                                : prev.roleIds.filter((id) => id !== role.id),
                            }))
                          }
                        />
                        {role.name}
                      </label>
                    ))
                  )}
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <Button type="button" variant="outline" onClick={closeForm}>
                  {t('common.cancel')}
                </Button>
                <Button type="submit" disabled={createUserMutation.isPending || updateUserMutation.isPending}>
                  {createUserMutation.isPending || updateUserMutation.isPending ? 'Saving...' : 'Save'}
                </Button>
              </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}