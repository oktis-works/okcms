import { useState } from 'react';
import { Plus, Search, MoreHorizontal, Edit, Trash2, Shield, Key, User, Mail } from 'lucide-react';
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
  const [role, setRole] = useState('');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const { confirm } = useConfirm();

  const { data, isLoading } = useQuery({
    queryKey: ['users', page, search, status, role],
    queryFn: async () => {
      const params = new URLSearchParams({ page: page.toString(), limit: '20' });
      if (search) params.append('search', search);
      if (status) params.append('status', status);
      if (role) params.append('role', role);
      const response = await api.get(`/api/v1/users?${params}`);
      return response.data as UserListResponse;
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => api.delete(`/api/v1/users/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['users'] });
      toast.success(t('cms.users.deleted'));
    },
    onError: () => toast.error(t('cms.common.failedToDelete')),
  });

  const toggleStatusMutation = useMutation({
    mutationFn: ({ id, status }: { id: string; status: 'ACTIVE' | 'INACTIVE' }) =>
      api.put(`/api/v1/users/${id}`, { status }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['users'] });
      toast.success(t('cms.users.statusUpdated'));
    },
    onError: () => toast.error(t('cms.users.failedToUpdateStatus')),
  });

  const bulkMutation = useMutation({
    mutationFn: ({ ids, action }: { ids: string[]; action: 'activate' | 'deactivate' | 'delete' }) =>
      api.patch('/api/v1/users/bulk', { ids, action }),
    onSuccess: () => {
      setSelectedIds([]);
      queryClient.invalidateQueries({ queryKey: ['users'] });
      toast.success(t('cms.common.success'));
    },
    onError: () => toast.error(t('cms.common.failedToUpdate')),
  });

  const toggleSelected = (id: string, checked: boolean) => {
    setSelectedIds((current) => checked ? [...new Set([...current, id])] : current.filter((item) => item !== id));
  };

  const changePasswordMutation = useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: { currentPassword: string; newPassword: string } }) =>
      api.post(`/api/v1/users/${id}/password`, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['users'] });
      toast.success(t('cms.users.passwordChanged'));
    },
    onError: () => toast.error(t('cms.users.failedToChangePassword')),
  });

  const [showForm, setShowForm] = useState(false);
  const [editingUser, setEditingUser] = useState<User | null>(null);
  const [changePasswordUser, setChangePasswordUser] = useState<User | null>(null);
  const [changePasswordForm, setChangePasswordForm] = useState({
    currentPassword: '',
    newPassword: '',
  });
  const [form, setForm] = useState({
    name: '',
    email: '',
    password: '',
    status: 'ACTIVE' as User['status'],
    roleIds: [] as string[],
  });

  const { data: availableRoles = [] } = useQuery<Role[]>({
    queryKey: ['roles-for-users'],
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
      toast.success(t('cms.users.created'));
      closeForm();
    },
    onError: () => toast.error(t('cms.users.failedToCreate')),
  });

  const updateUserMutation = useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: { email: string; name?: string; status: User['status']; roleIds: string[] } }) =>
      api.put(`/api/v1/users/${id}`, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['users'] });
      toast.success(t('cms.users.updated'));
      closeForm();
    },
    onError: () => toast.error(t('cms.users.failedToUpdate')),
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

  const openChangePassword = (user: User) => {
    setChangePasswordUser(user);
    setChangePasswordForm({ currentPassword: '', newPassword: '' });
  };

  const closeForm = () => {
    setShowForm(false);
    setEditingUser(null);
  };

  const closeChangePassword = () => {
    setChangePasswordUser(null);
    setChangePasswordForm({ currentPassword: '', newPassword: '' });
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
        toast.error(t('cms.users.passwordMinLength'));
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

  const handleChangePasswordSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    if (!changePasswordUser) return;
    if (!changePasswordForm.currentPassword || !changePasswordForm.newPassword) return;
    if (changePasswordForm.newPassword.length < 8) {
      toast.error(t('cms.users.passwordMinLength'));
      return;
    }
    changePasswordMutation.mutate({
      id: changePasswordUser.id,
      payload: {
        currentPassword: changePasswordForm.currentPassword,
        newPassword: changePasswordForm.newPassword,
      },
    });
    closeChangePassword();
  };

  const copyEmail = (email: string) => {
    try {
      navigator.clipboard.writeText(email);
    } catch {
      // Fallback for browsers without Clipboard API support
      const textarea = document.createElement('textarea');
      textarea.value = email;
      textarea.setAttribute('readonly', '');
      textarea.style.position = 'absolute';
      textarea.style.left = '-9999px';
      document.body.appendChild(textarea);
      textarea.select();
      try {
        document.execCommand('copy');
      } catch {
        // Silent fallback: clipboard not available
      }
      document.body.removeChild(textarea);
    }
    toast.success(t('cms.users.emailCopied'));
  };

  return (
    <div className="container mx-auto px-4 py-6">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-3xl font-bold">{t('cms.users.title')}</h1>
          <p className="text-muted-foreground">{t('cms.users.manage')}</p>
        </div>
        <Button onClick={openCreate} className="btn btn-primary">
          <Plus className="h-4 w-4 mr-2" />
          {t('cms.users.addNew')}
        </Button>
      </div>

      {/* Filters */}
      <Card className="mb-6">
        <CardContent className="pt-4">
          <div className="flex flex-wrap gap-4">
            <div className="relative flex-1 min-w-[250px]">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder={t('cms.users.searchPlaceholder')}
                value={search}
                onChange={(e) => { setSearch(e.target.value); setPage(1); }}
                onKeyDown={(e) => e.key === 'Enter' && setPage(1)}
                className="pl-10"
              />
            </div>
            <Select value={status} onValueChange={setStatus}>
              <SelectTrigger className="w-[180px]">
                <SelectValue placeholder={t('cms.common.status')} />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="">{t('cms.common.selectAll')}</SelectItem>
                <SelectItem value="ACTIVE">{t('cms.users.active')}</SelectItem>
                <SelectItem value="INACTIVE">{t('cms.users.inactive')}</SelectItem>
              </SelectContent>
            </Select>
            <Select value={role} onValueChange={(value) => { setRole(value); setPage(1); }}>
              <SelectTrigger className="w-[180px]"><SelectValue placeholder={t('cms.users.roles')} /></SelectTrigger>
              <SelectContent>
                <SelectItem value="">{t('cms.common.selectAll')}</SelectItem>
                {availableRoles.map((availableRole) => <SelectItem key={availableRole.id} value={availableRole.slug}>{availableRole.name}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      {selectedIds.length > 0 && (
        <Card className="mb-6">
          <CardContent className="py-3 flex flex-wrap items-center gap-2">
            <span className="text-sm text-muted-foreground">{t('cms.users.bulkActions')}: {selectedIds.length}</span>
            <Button size="sm" onClick={() => bulkMutation.mutate({ ids: selectedIds, action: 'activate' })} disabled={bulkMutation.isPending}>{t('cms.users.activate')}</Button>
            <Button size="sm" variant="outline" onClick={() => bulkMutation.mutate({ ids: selectedIds, action: 'deactivate' })} disabled={bulkMutation.isPending}>{t('cms.users.deactivate')}</Button>
            <Button size="sm" variant="destructive" onClick={() => bulkMutation.mutate({ ids: selectedIds, action: 'delete' })} disabled={bulkMutation.isPending}>{t('cms.common.delete')}</Button>
            <Button size="sm" variant="ghost" onClick={() => setSelectedIds([])}>{t('cms.common.clear')}</Button>
          </CardContent>
        </Card>
      )}

      {/* Users Table */}
      <Card>
        <CardContent className="p-0">
          {isLoading ? (
            <div className="p-8 text-center">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto" />
              <p className="mt-4 text-muted-foreground">{t('cms.common.loading')}</p>
            </div>
          ) : (
            <>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-[50px]"><Checkbox checked={data!.data.length > 0 && data!.data.every((user) => selectedIds.includes(user.id))} onCheckedChange={(checked) => data?.data.forEach((user) => toggleSelected(user.id, checked === true))} aria-label={t('cms.common.selectAll')} /></TableHead>
                    <TableHead className="w-[50px]">{t('cms.common.number')}</TableHead>
                    <TableHead>{t('cms.users.user')}</TableHead>
                    <TableHead>{t('cms.users.email')}</TableHead>
                    <TableHead className="hidden md:table-cell">{t('cms.users.roles')}</TableHead>
                    <TableHead>{t('cms.common.status')}</TableHead>
                    <TableHead className="hidden lg:table-cell">{t('cms.users.lastLogin')}</TableHead>
                    <TableHead className="w-[140px]">{t('cms.common.actions')}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {data?.data.map((user, index) => (
                    <TableRow key={user.id}>
                      <TableCell><Checkbox checked={selectedIds.includes(user.id)} onCheckedChange={(checked) => toggleSelected(user.id, checked === true)} aria-label={user.email} /></TableCell>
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
                            <p className="font-medium">{user.name || t('cms.users.noName')}</p>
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
                          {user.status === 'ACTIVE' ? t('cms.users.active') : t('cms.users.inactive')}
                        </Badge>
                      </TableCell>
                      <TableCell className="hidden lg:table-cell text-muted-foreground">
                        {user.lastLoginAt ? formatRelativeTime(user.lastLoginAt) : t('cms.users.never')}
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
                              {t('cms.common.edit')}
                            </DropdownMenuItem>
                            <DropdownMenuItem asChild>
                              <a href="#" onClick={(e) => { e.preventDefault(); copyEmail(user.email); }}>
                                <Mail className="h-4 w-4 mr-2" />
                                {t('cms.users.copyEmail')}
                              </a>
                            </DropdownMenuItem>
                            <DropdownMenuItem onClick={() => openChangePassword(user)}>
                              <Key className="h-4 w-4 mr-2" />
                              {t('cms.users.changePassword')}
                            </DropdownMenuItem>
                            <DropdownMenuItem onClick={() => toggleStatusMutation.mutate({ id: user.id, status: user.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE' })} disabled={toggleStatusMutation.isPending || changePasswordMutation.isPending}>
                              <Shield className="h-4 w-4 mr-2" />
                              {user.status === 'ACTIVE' ? t('cms.users.deactivate') : t('cms.users.activate')}
                            </DropdownMenuItem>
                            <DropdownMenuItem onClick={() => confirm({
                              title: t('cms.users.deleteConfirmTitle'),
                              description: t('users.deleteConfirmDescription', { name: user.name || user.email }),
                              variant: 'destructive',
                              onConfirm: () => deleteMutation.mutate(user.id),
                            })} className="text-destructive">
                              <Trash2 className="h-4 w-4 mr-2" />
                              {t('cms.common.delete')}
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
                    {t('pagination.showing', { from: (page - 1) * 20 + 1, to: Math.min(page * 20, data.pagination.total), total: data.pagination.total })} {t('cms.users.users')}
                  </p>
                  <div className="flex gap-2">
                    <Button variant="outline" size="sm" onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page === 1}>
                      {t('cms.common.previous')}
                    </Button>
                    <Button variant="outline" size="sm" onClick={() => setPage(p => Math.min(data!.pagination.totalPages, p + 1))} disabled={page === data.pagination.totalPages}>
                      {t('cms.common.next')}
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
            <DialogTitle>{editingUser ? t('cms.users.editUser') : t('cms.users.newUser')}</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleUserSubmit} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="user-name">{t('cms.common.name')}</Label>
                <Input
                  id="user-name"
                  value={form.name}
                  onChange={(event) => setForm({ ...form, name: event.target.value })}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="user-email">{t('cms.users.emailRequired')}</Label>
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
                  <Label htmlFor="user-password">{t('cms.users.passwordRequired')}</Label>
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
                <Label>{t('cms.common.status')}</Label>
                <Select
                  value={form.status}
                  onValueChange={(value) => setForm({ ...form, status: value as User['status'] })}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="ACTIVE">{t('cms.users.active')}</SelectItem>
                    <SelectItem value="INACTIVE">{t('cms.users.inactive')}</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>{t('cms.users.roles')}</Label>
                <div className="flex flex-wrap gap-3 border rounded-lg p-3">
                  {availableRoles.length === 0 ? (
                    <span className="text-sm text-muted-foreground">{t('cms.users.noRoleAvailable')}</span>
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
                  {t('cms.common.cancel')}
                </Button>
                <Button type="submit" disabled={createUserMutation.isPending || updateUserMutation.isPending}>
                  {createUserMutation.isPending || updateUserMutation.isPending ? t('cms.common.saving') : t('cms.users.save')}
                </Button>
              </div>
          </form>
        </DialogContent>
      </Dialog>

      {changePasswordUser && (
        <Dialog open={!!changePasswordUser} onOpenChange={(open) => { if (!open) closeChangePassword(); }}>
          <DialogContent className="max-w-md">
            <DialogHeader>
              <DialogTitle>{t('cms.users.changePassword')}</DialogTitle>
            </DialogHeader>
            <form onSubmit={handleChangePasswordSubmit} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="cp-current-password">{t('cms.users.currentPassword')}</Label>
                <Input
                  id="cp-current-password"
                  type="password"
                  value={changePasswordForm.currentPassword}
                  onChange={(event) => setChangePasswordForm({ ...changePasswordForm, currentPassword: event.target.value })}
                  required
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="cp-new-password">{t('cms.users.newPassword')}</Label>
                <Input
                  id="cp-new-password"
                  type="password"
                  value={changePasswordForm.newPassword}
                  onChange={(event) => setChangePasswordForm({ ...changePasswordForm, newPassword: event.target.value })}
                  minLength={8}
                  required
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <Button type="button" variant="outline" onClick={closeChangePassword}>
                  {t('cms.common.cancel')}
                </Button>
                <Button type="submit" disabled={changePasswordMutation.isPending}>
                  {changePasswordMutation.isPending ? t('cms.common.saving') : t('cms.users.save')}
                </Button>
              </div>
            </form>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}
