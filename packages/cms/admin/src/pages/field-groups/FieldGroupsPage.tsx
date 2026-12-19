import { useState, ComponentType } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus, Search, MoreHorizontal, Edit, Trash2, Copy, Eye, Database, Text, Mail, Image, File, Calendar, Clock, Palette, Link, Phone, Barcode, LayoutList, Settings, Hash, Pin, AlertCircle, HelpCircle } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { useToast } from '@/hooks/useToast';
import { useConfirm } from '@/hooks/useConfirm';
import { useTranslation } from '@/hooks/useTranslation';
import type { FieldNode } from '@/lib/field-types';

interface LocationRule {
  param: string;
  operator: string;
  value: string;
}

interface FieldGroup {
  id: string;
  name: string;
  slug: string;
  key: string;
  position: 'normal' | 'side' | 'after_title';
  style: 'standard' | 'seamless' | 'grouped';
  active: boolean;
  locationRules: LocationRule[][];
  fields?: FieldNode[];
  fieldsCount?: number;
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

// Maps icon names stored in the database (field_type_extensions.icon) to
// real lucide components. Avoids rendering raw DB values (including emojis).
const FIELD_TYPE_ICONS: Record<string, ComponentType<{ className?: string }>> = {
  text: Text,
  email: Mail,
  image: Image,
  file: File,
  calendar: Calendar,
  clock: Clock,
  color: Palette,
  link: Link,
  phone: Phone,
  barcode: Barcode,
  list: LayoutList,
  settings: Settings,
  hash: Hash,
  pin: Pin,
  alert: AlertCircle,
  help: HelpCircle,
  edit: Edit,
};

function FieldTypeIcon({ name, className }: { name: string | null | undefined; className?: string }) {
  const Icon = FIELD_TYPE_ICONS[name ?? ''] ?? HelpCircle;
  return <Icon className={className} />;
}

export function FieldGroupsPage() {
  const { t } = useTranslation();
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [activeFilter, setActiveFilter] = useState<'all' | 'active' | 'inactive'>('all');
  const [previewGroup, setPreviewGroup] = useState<FieldGroup | null>(null);
  const navigate = useNavigate();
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

  const deleteMutation = useMutation({
    mutationFn: (id: string) => api.delete(`/api/v1/field-groups/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['field-groups'] });
      toast.success(t('cms.fieldGroups.deleted'));
    },
    onError: () => toast.error(t('cms.common.failedToDelete')),
  });

  const duplicateMutation = useMutation({
    mutationFn: async (group: FieldGroup) => {
      // The list endpoint does not include fields, so load the full group first.
      const detail = await api.get(`/api/v1/field-groups/${group.id}`);
      const full = detail.data.data as FieldGroup;
      return api.post('/api/v1/field-groups', {
        name: `${full.name} (copy)`,
        slug: `${full.slug}-copia`,
        key: `${full.key}_copy`,
        position: full.position,
        style: full.style,
        active: false,
        locationRules: full.locationRules,
        fields: full.fields ?? [],
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['field-groups'] });
      toast.success(t('cms.fieldGroups.duplicated'));
    },
    onError: () => toast.error(t('cms.fieldGroups.failedToDuplicate')),
  });

  function openCreate() {
    navigate('/field-groups/new');
  }

  function openEditor(group: FieldGroup) {
    navigate(`/field-groups/${group.id}`);
  }

  async function openPreview(group: FieldGroup) {
    const detail = await api.get(`/api/v1/field-groups/${group.id}`);
    setPreviewGroup(detail.data.data as FieldGroup);
  }

  return (
    <div className="container mx-auto px-4 py-6">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-3xl font-bold">{t('cms.fieldGroups.title')}</h1>
          <p className="text-muted-foreground">{t('cms.fieldGroups.description')}</p>
        </div>
        <Button onClick={openCreate} className="btn btn-primary">
          <Plus className="h-4 w-4 mr-2" />
          {t('cms.fieldGroups.addNew')}
        </Button>
      </div>

      {/* Filters */}
      <Card className="mb-6">
        <CardContent className="pt-4">
          <div className="flex flex-wrap gap-4">
            <div className="relative flex-1 min-w-[250px]">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder={t('cms.fieldGroups.searchPlaceholder')}
                value={search}
                onChange={(e) => { setSearch(e.target.value); setPage(1); }}
                onKeyDown={(e) => e.key === 'Enter' && setPage(1)}
                className="pl-10"
              />
            </div>
            <Select value={activeFilter} onValueChange={(value) => setActiveFilter(value as 'all' | 'active' | 'inactive')}>
              <SelectTrigger className="w-[160px]">
                <SelectValue placeholder={t('cms.common.status')} />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">{t('cms.common.selectAll')}</SelectItem>
                <SelectItem value="active">{t('cms.common.active')}</SelectItem>
                <SelectItem value="inactive">{t('cms.common.inactive')}</SelectItem>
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
              <p className="mt-4 text-muted-foreground">{t('cms.common.loading')}</p>
            </div>
          ) : (
            <>
              <div className="overflow-x-auto">
                <Table className="w-full">
                  <TableHeader>
                    <TableRow className="border-b border-border">
                      <TableHead className="text-left p-4 font-medium text-muted-foreground">Group</TableHead>
                      <TableHead className="text-left p-4 font-medium text-muted-foreground hidden md:table-cell">Chave</TableHead>
                      <TableHead className="text-left p-4 font-medium text-muted-foreground hidden lg:table-cell">Position</TableHead>
                      <TableHead className="text-left p-4 font-medium text-muted-foreground hidden lg:table-cell">Fields</TableHead>
                      <TableHead className="text-left p-4 font-medium text-muted-foreground hidden xl:table-cell">Regras</TableHead>
                      <TableHead className="text-left p-4 font-medium text-muted-foreground">{t('cms.common.status')}</TableHead>
                      <TableHead className="text-right p-4 font-medium text-muted-foreground w-[140px]">{t('cms.common.actions')}</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {data?.data.map(group => (
                      <TableRow key={group.id} className="border-b border-border/50 hover:bg-accent/50 transition-colors">
                        <TableCell className="p-4">
                          <div className="font-medium">{group.name}</div>
                          <div className="text-sm text-muted-foreground">{group.slug}</div>
                        </TableCell>
                        <TableCell className="p-4 hidden md:table-cell"><code>{group.key}</code></TableCell>
                        <TableCell className="p-4 hidden lg:table-cell">
                          <Badge variant="secondary">{t(`fieldGroups.position.${group.position}`)}</Badge>
                        </TableCell>
                        <TableCell className="p-4 hidden lg:table-cell">
                          <span className="text-sm text-muted-foreground">{t('fieldGroups.fieldsCount', { count: group.fieldsCount ?? group.fields?.length ?? 0 })}</span>
                        </TableCell>
                        <TableCell className="p-4 hidden xl:table-cell">
                          <span className="text-sm text-muted-foreground">{t('fieldGroups.ruleGroupsCount', { count: group.locationRules.length })}</span>
                        </TableCell>
                        <TableCell className="p-4">
                          <Badge variant={group.active ? 'default' : 'secondary'}>
                            {group.active ? t('cms.common.active') : t('cms.common.inactive')}
                          </Badge>
                        </TableCell>
                        <TableCell className="p-4 text-right">
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <Button variant="ghost" className="h-8 w-8 p-0">
                                <MoreHorizontal className="h-4 w-4" />
                              </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end">
                              <DropdownMenuItem onClick={() => openEditor(group)}>
                                <Edit className="h-4 w-4 mr-2" />
                                {t('cms.common.edit')}
                              </DropdownMenuItem>
                              <DropdownMenuItem onClick={() => openPreview(group)}>
                                <Eye className="h-4 w-4 mr-2" />
                                {t('cms.common.preview')} {t('cms.fieldGroups.fields')}
                              </DropdownMenuItem>
                              <DropdownMenuItem onClick={() => duplicateMutation.mutate(group)}>
                                <Copy className="h-4 w-4 mr-2" />
                                {t('cms.common.duplicate')}
                              </DropdownMenuItem>
                              <DropdownMenuItem onClick={() => confirm({
                                title: t('cms.common.delete'),
                                description: t('fieldGroups.deleteConfirm', { name: group.name }),
                                variant: 'destructive',
                                onConfirm: () => deleteMutation.mutate(group.id),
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
                      {t('pagination.showing', { from: (page - 1) * 20 + 1, to: Math.min(page * 20, data.pagination.total), total: data.pagination.total })}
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
            {t('cms.fieldGroups.availableFieldTypes')}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <Table className="w-full">
              <TableHeader>
                <TableRow className="border-b border-border">
                  <TableHead className="text-left p-4 font-medium text-muted-foreground">Categoria</TableHead>
                  <TableHead className="text-left p-4 font-medium text-muted-foreground">{t('cms.common.type')}</TableHead>
                  <TableHead className="text-left p-4 font-medium text-muted-foreground">Label</TableHead>
                  <TableHead className="text-left p-4 font-medium text-muted-foreground">{t('cms.fieldGroups.icon')}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {Object.entries(fieldTypesData?.grouped || {}).filter(([category]) => category !== 'block').flatMap(([category, types]) =>
                  types.map((type, i) => (
                    <TableRow key={type.type} className="border-b border-border/50">
                      <TableCell className="p-4">{i === 0 ? <span className="font-medium capitalize">{category}</span> : ''}</TableCell>
                      <TableCell className="p-4"><code>{type.type}</code></TableCell>
                      <TableCell className="p-4">{type.label}</TableCell>
                      <TableCell className="p-4">
                        <FieldTypeIcon name={type.icon} className="text-lg" />
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      {/* Preview Modal */}
      <Dialog open={!!previewGroup} onOpenChange={(open) => { if (!open) setPreviewGroup(null); }}>
        {previewGroup && (
          <DialogContent className="max-w-xl p-0 gap-0">
            <DialogHeader className="p-6 border-b">
              <DialogTitle>{previewGroup.name}</DialogTitle>
              <DialogDescription>{previewGroup.slug} · {t(`fieldGroups.position.${previewGroup.position}`)}</DialogDescription>
            </DialogHeader>
            <div className="p-6 space-y-4 max-h-[70vh] overflow-y-auto">
              <div>
                <h3 className="font-medium mb-2">{t('cms.fieldGroups.fields')}</h3>
                {previewGroup.fields?.length === 0 ? (
                  <p className="text-sm text-muted-foreground">{t('cms.fieldGroups.noField')}</p>
                ) : (
                  <ul className="space-y-2">
                    {previewGroup.fields?.map((field) => (
                      <li key={field.fieldName} className="flex items-center justify-between border rounded-lg p-2">
                        <span className="text-sm">{field.name || field.fieldName}</span>
                        <div className="flex items-center gap-2">
                          <Badge variant="secondary" className="text-xs">{field.type}</Badge>
                          {field.isRequired && <Badge variant="outline" className="text-xs">Required</Badge>}
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
              <div>
                <h3 className="font-medium mb-2">{t('cms.fieldGroups.locationRules')}</h3>
                {previewGroup.locationRules.length === 0 ? (
                  <p className="text-sm text-muted-foreground">{t('cms.fieldGroups.appearsOnAllContent')}</p>
                ) : (
                  <ul className="space-y-2">
                    {previewGroup.locationRules.map((group, index) => (
                      <li key={index} className="border rounded-lg p-2 text-sm">
                        {group.map((rule) => `${rule.param} ${rule.operator === 'eq' ? '=' : '≠'} ${rule.value}`).join(' OU ')}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
            <DialogFooter className="p-6 border-t">
              <Button variant="outline" onClick={() => setPreviewGroup(null)}>{t('cms.common.close')}</Button>
            </DialogFooter>
          </DialogContent>
        )}
      </Dialog>
    </div>
  );
}
