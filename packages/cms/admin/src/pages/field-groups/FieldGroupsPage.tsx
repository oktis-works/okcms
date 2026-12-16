import { useState, ComponentType } from 'react';
import { Plus, Search, MoreHorizontal, Edit, Trash2, Copy, Eye, Database, Text, Mail, Image, File, Calendar, Clock, Palette, Link, Phone, Barcode, LayoutList, Settings, Hash, Pin, AlertCircle, HelpCircle } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Badge } from '@/components/ui/badge';
import { Checkbox } from '@/components/ui/checkbox';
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

interface FieldGroupFormState {
  name: string;
  slug: string;
  key: string;
  position: FieldGroup['position'];
  style: FieldGroup['style'];
  active: boolean;
  locationRules: LocationRule[][];
  fields: FieldNode[];
}

const emptyForm: FieldGroupFormState = {
  name: '',
  slug: '',
  key: '',
  position: 'normal',
  style: 'standard',
  active: true,
  locationRules: [],
  fields: [],
};

const RULE_PARAMS = [
  'content_type',
  'content_slug',
  'taxonomy',
  'term',
  'user_role',
  'template',
  'post_status',
  'block',
] as const;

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
  const [showCreate, setShowCreate] = useState(false);
  const [editingGroup, setEditingGroup] = useState<FieldGroup | null>(null);
  const [previewGroup, setPreviewGroup] = useState<FieldGroup | null>(null);
  const [formData, setFormData] = useState<FieldGroupFormState>(emptyForm);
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
    mutationFn: (data: FieldGroupFormState) => api.post('/api/v1/field-groups', data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['field-groups'] });
      toast.success(t('fieldGroups.created'));
      closeForm();
    },
    onError: () => toast.error(t('common.failedToCreate')),
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, data }: { id: string; data: FieldGroupFormState }) =>
      api.put(`/api/v1/field-groups/${id}`, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['field-groups'] });
      toast.success(t('fieldGroups.updated'));
      closeForm();
    },
    onError: () => toast.error(t('common.failedToUpdate')),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => api.delete(`/api/v1/field-groups/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['field-groups'] });
      toast.success(t('fieldGroups.deleted'));
    },
    onError: () => toast.error(t('common.failedToDelete')),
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
      toast.success(t('fieldGroups.duplicated'));
    },
    onError: () => toast.error(t('fieldGroups.failedToDuplicate')),
  });

  function openCreate() {
    setEditingGroup(null);
    setFormData(emptyForm);
    setShowCreate(true);
  }

  async function startEdit(group: FieldGroup) {
    // Load the normalized field tree before editing so saving never wipes fields.
    const detail = await api.get(`/api/v1/field-groups/${group.id}`);
    const full = detail.data.data as FieldGroup;
    setEditingGroup(full);
    setFormData({
      name: full.name,
      slug: full.slug,
      key: full.key,
      position: full.position,
      style: full.style,
      active: full.active,
      locationRules: full.locationRules ?? [],
      fields: full.fields ?? [],
    });
    setShowCreate(true);
  }

  async function openPreview(group: FieldGroup) {
    const detail = await api.get(`/api/v1/field-groups/${group.id}`);
    setPreviewGroup(detail.data.data as FieldGroup);
  }

  function closeForm() {
    setShowCreate(false);
    setEditingGroup(null);
    setFormData(emptyForm);
  }

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    if (!formData.name || !formData.slug || !formData.key) return;
    if (editingGroup) {
      updateMutation.mutate({ id: editingGroup.id, data: formData });
    } else {
      createMutation.mutate(formData);
    }
  };

  const updateField = (index: number, updates: Partial<FieldNode>) => {
    setFormData((prev) => ({
      ...prev,
      fields: prev.fields.map((field, i) => (i === index ? { ...field, ...updates } : field)),
    }));
  };

  const addField = () => {
    setFormData((prev) => ({
      ...prev,
      fields: [
        ...prev.fields,
        { id: crypto.randomUUID(), fieldName: '', name: '', type: 'text', isRequired: false, fieldGroupId: '', parentFieldId: null, layoutId: null, category: null, config: {}, validation: {}, conditionalLogic: [], sortOrder: 0, instructions: null, placeholder: null, wrapperWidth: null, wrapperClass: null, fieldVisibility: 'visible', choices: [], subfields: [], layouts: [], createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() },
      ],
    }));
  };

  const removeField = (index: number) => {
    setFormData((prev) => ({ ...prev, fields: prev.fields.filter((_, i) => i !== index) }));
  };

  const addRuleGroup = () => {
    setFormData((prev) => ({
      ...prev,
      locationRules: [...prev.locationRules, [{ param: 'content_type', operator: 'eq', value: '' }]],
    }));
  };

  const addRule = (groupIndex: number) => {
    setFormData((prev) => ({
      ...prev,
      locationRules: prev.locationRules.map((group, i) =>
        i === groupIndex ? [...group, { param: 'content_type', operator: 'eq', value: '' }] : group
      ),
    }));
  };

  const updateRule = (groupIndex: number, ruleIndex: number, updates: Partial<LocationRule>) => {
    setFormData((prev) => ({
      ...prev,
      locationRules: prev.locationRules.map((group, i) =>
        i === groupIndex
          ? group.map((rule, j) => (j === ruleIndex ? { ...rule, ...updates } : rule))
          : group
      ),
    }));
  };

  const removeRule = (groupIndex: number, ruleIndex: number) => {
    setFormData((prev) => ({
      ...prev,
      locationRules: prev.locationRules
        .map((group, i) => (i === groupIndex ? group.filter((_, j) => j !== ruleIndex) : group))
        .filter((group) => group.length > 0),
    }));
  };

  const isSaving = createMutation.isPending || updateMutation.isPending;

  return (
    <div className="container mx-auto px-4 py-6">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-3xl font-bold">{t('fieldGroups.title')}</h1>
          <p className="text-muted-foreground">{t('fieldGroups.description')}</p>
        </div>
        <Button onClick={openCreate} className="btn btn-primary">
          <Plus className="h-4 w-4 mr-2" />
          {t('fieldGroups.addNew')}
        </Button>
      </div>

      {/* Filters */}
      <Card className="mb-6">
        <CardContent className="pt-4">
          <div className="flex flex-wrap gap-4">
            <div className="relative flex-1 min-w-[250px]">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder={t('fieldGroups.searchPlaceholder')}
                value={search}
                onChange={(e) => { setSearch(e.target.value); setPage(1); }}
                onKeyDown={(e) => e.key === 'Enter' && setPage(1)}
                className="pl-10"
              />
            </div>
            <Select value={activeFilter} onValueChange={(value) => setActiveFilter(value as 'all' | 'active' | 'inactive')}>
              <SelectTrigger className="w-[160px]">
                <SelectValue placeholder={t('common.status')} />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">{t('common.selectAll')}</SelectItem>
                <SelectItem value="active">{t('common.active')}</SelectItem>
                <SelectItem value="inactive">{t('common.inactive')}</SelectItem>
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
              <p className="mt-4 text-muted-foreground">{t('common.loading')}</p>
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
                      <TableHead className="text-left p-4 font-medium text-muted-foreground">{t('common.status')}</TableHead>
                      <TableHead className="text-right p-4 font-medium text-muted-foreground w-[140px]">{t('common.actions')}</TableHead>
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
                            {group.active ? t('common.active') : t('common.inactive')}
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
                              <DropdownMenuItem onClick={() => startEdit(group)}>
                                <Edit className="h-4 w-4 mr-2" />
                                {t('common.edit')}
                              </DropdownMenuItem>
                              <DropdownMenuItem onClick={() => openPreview(group)}>
                                <Eye className="h-4 w-4 mr-2" />
                                {t('common.preview')} {t('fieldGroups.fields')}
                              </DropdownMenuItem>
                              <DropdownMenuItem onClick={() => duplicateMutation.mutate(group)}>
                                <Copy className="h-4 w-4 mr-2" />
                                {t('common.duplicate')}
                              </DropdownMenuItem>
                              <DropdownMenuItem onClick={() => confirm({
                                title: t('common.delete'),
                                description: t('fieldGroups.deleteConfirm', { name: group.name }),
                                variant: 'destructive',
                                onConfirm: () => deleteMutation.mutate(group.id),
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
                      {t('pagination.showing', { from: (page - 1) * 20 + 1, to: Math.min(page * 20, data.pagination.total), total: data.pagination.total })}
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
            {t('fieldGroups.availableFieldTypes')}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <Table className="w-full">
              <TableHeader>
                <TableRow className="border-b border-border">
                  <TableHead className="text-left p-4 font-medium text-muted-foreground">Categoria</TableHead>
                  <TableHead className="text-left p-4 font-medium text-muted-foreground">{t('common.type')}</TableHead>
                  <TableHead className="text-left p-4 font-medium text-muted-foreground">Label</TableHead>
                  <TableHead className="text-left p-4 font-medium text-muted-foreground">{t('fieldGroups.icon')}</TableHead>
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

      {/* Create / Edit Modal */}
      <Dialog open={showCreate} onOpenChange={(open) => { if (!open) closeForm(); }}>
        <DialogContent className="max-w-3xl p-0 gap-0">
          <DialogHeader className="p-6 border-b">
            <DialogTitle>{editingGroup ? t('fieldGroups.edit') : t('fieldGroups.addNew')}</DialogTitle>
          </DialogHeader>

          <form onSubmit={handleSubmit} className="p-6 space-y-6 max-h-[70vh] overflow-y-auto">
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="fg-name">{t('common.name')}</Label>
                  <Input
                    id="fg-name"
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="fg-slug">{t('common.slug')}</Label>
                  <Input
                    id="fg-slug"
                    value={formData.slug}
                    onChange={(e) => setFormData({ ...formData, slug: e.target.value })}
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="fg-key">{t('fieldGroups.key')}</Label>
                  <Input
                    id="fg-key"
                    value={formData.key}
                    onChange={(e) => setFormData({ ...formData, key: e.target.value })}
                    placeholder={t('fieldGroups.keyExample')}
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label>{t('fieldGroups.position')}</Label>
                  <Select
                    value={formData.position}
                    onValueChange={(value) => setFormData({ ...formData, position: value as FieldGroup['position'] })}
                  >
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="normal">{t('fieldGroups.position.normal')}</SelectItem>
                      <SelectItem value="side">{t('fieldGroups.position.side')}</SelectItem>
                      <SelectItem value="after_title">{t('fieldGroups.position.after_title')}</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>{t('fieldGroups.style')}</Label>
                  <Select
                    value={formData.style}
                    onValueChange={(value) => setFormData({ ...formData, style: value as FieldGroup['style'] })}
                  >
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="standard">{t('fieldGroups.style.standard')}</SelectItem>
                      <SelectItem value="seamless">{t('fieldGroups.style.seamless')}</SelectItem>
                      <SelectItem value="grouped">{t('fieldGroups.style.grouped')}</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <label className="flex items-center gap-2 text-sm self-end pb-2">
                  <Checkbox
                    checked={formData.active}
                    onCheckedChange={(checked) => setFormData({ ...formData, active: checked === true })}
                  />
                  {t('common.active')}
                </label>
              </div>

              {/* Fields */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="font-medium">{t('fieldGroups.fieldsCount', { count: formData.fields.length })}</h3>
                  <Button type="button" variant="outline" size="sm" onClick={addField}>
                    <Plus className="h-4 w-4 mr-1" /> {t('fieldGroups.addField')}
                  </Button>
                </div>
                {formData.fields.length === 0 ? (
                  <p className="text-sm text-muted-foreground">{t('fieldGroups.noFields')}</p>
                ) : (
                  <div className="space-y-2">
                    {formData.fields.map((field, index) => (
                      <div key={index} className="grid gap-2 sm:grid-cols-[1fr_1fr_1fr_auto_auto] items-center border rounded-lg p-2">
                        <Input
                          placeholder={t('fieldGroups.keyField')}
                          value={field.fieldName}
                          onChange={(e) => updateField(index, { fieldName: e.target.value })}
                        />
                        <Input
                          placeholder={t('fieldGroups.labelField')}
                          value={field.name}
                          onChange={(e) => updateField(index, { name: e.target.value })}
                        />
                        <Select
                          value={field.type}
                          onValueChange={(value) => updateField(index, { type: value })}
                        >
                          <SelectTrigger><SelectValue /></SelectTrigger>
                          <SelectContent>
                            {(fieldTypesData?.data ?? []).filter((type) => type.category !== 'block').map((type) => (
                              <SelectItem key={type.type} value={type.type}>{type.label}</SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        <label className="flex items-center gap-1 text-xs whitespace-nowrap">
                          <Checkbox
                            checked={field.isRequired}
                            onCheckedChange={(checked) => updateField(index, { isRequired: checked === true })}
                          />
                          {t('fieldGroups.required')}
                        </label>
                        <Button type="button" variant="ghost" size="sm" onClick={() => removeField(index)}>
                          <Trash2 className="h-4 w-4 text-destructive" />
                        </Button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Location rules */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="font-medium">{t('fieldGroups.locationRules')}</h3>
                  <Button type="button" variant="outline" size="sm" onClick={addRuleGroup}>
                    <Plus className="h-4 w-4 mr-1" /> {t('fieldGroups.addGroup')}
                  </Button>
                </div>
                <p className="text-xs text-muted-foreground">
                  {t('fieldGroups.rulesHelpText')}
                </p>
                {formData.locationRules.map((ruleGroup, groupIndex) => (
                  <div key={groupIndex} className="border rounded-lg p-3 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-medium">{t('fieldGroups.ruleGroup', { number: groupIndex + 1 })}</span>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() =>
                          setFormData((prev) => ({
                            ...prev,
                            locationRules: prev.locationRules.filter((_, i) => i !== groupIndex),
                          }))
                        }
                      >
                        <Trash2 className="h-4 w-4 text-destructive" />
                      </Button>
                    </div>
                    {ruleGroup.map((rule, ruleIndex) => (
                      <div key={ruleIndex} className="grid gap-2 sm:grid-cols-[1fr_auto_1fr_auto] items-center">
                        <Select
                          value={rule.param}
                          onValueChange={(value) => updateRule(groupIndex, ruleIndex, { param: value })}
                        >
                          <SelectTrigger><SelectValue /></SelectTrigger>
                          <SelectContent>
                            {RULE_PARAMS.map((param) => (
                              <SelectItem key={param} value={param}>{param}</SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        <Select
                          value={rule.operator}
                          onValueChange={(value) => updateRule(groupIndex, ruleIndex, { operator: value })}
                        >
                          <SelectTrigger className="w-[90px]"><SelectValue /></SelectTrigger>
                          <SelectContent>
                            <SelectItem value="eq">=</SelectItem>
                            <SelectItem value="neq">≠</SelectItem>
                          </SelectContent>
                        </Select>
                        <Input
                          placeholder={t('fieldGroups.value')}
                          value={rule.value}
                          onChange={(e) => updateRule(groupIndex, ruleIndex, { value: e.target.value })}
                        />
                        <Button type="button" variant="ghost" size="sm" onClick={() => removeRule(groupIndex, ruleIndex)}>
                          <Trash2 className="h-4 w-4 text-destructive" />
                        </Button>
                      </div>
                    ))}
                    <Button type="button" variant="ghost" size="sm" onClick={() => addRule(groupIndex)}>
                      <Plus className="h-4 w-4 mr-1" /> {t('fieldGroups.addRule')}
                    </Button>
                  </div>
                ))}
              </div>

              <div className="flex justify-end gap-2 pt-4 border-t">
                <Button type="button" variant="outline" onClick={closeForm}>{t('common.cancel')}</Button>
                <Button type="submit" disabled={isSaving}>
                  {isSaving ? t('common.saving') : t('common.save')}
                </Button>
              </div>
          </form>
        </DialogContent>
      </Dialog>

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
                <h3 className="font-medium mb-2">{t('fieldGroups.fields')}</h3>
                {previewGroup.fields?.length === 0 ? (
                  <p className="text-sm text-muted-foreground">{t('fieldGroups.noField')}</p>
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
                <h3 className="font-medium mb-2">{t('fieldGroups.locationRules')}</h3>
                {previewGroup.locationRules.length === 0 ? (
                  <p className="text-sm text-muted-foreground">{t('fieldGroups.appearsOnAllContent')}</p>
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
              <Button variant="outline" onClick={() => setPreviewGroup(null)}>{t('common.close')}</Button>
            </DialogFooter>
          </DialogContent>
        )}
      </Dialog>
    </div>
  );
}
