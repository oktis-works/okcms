/**
 * FieldGroupEditor — individual Field Group edit page.
 *
 * Tabs: Fields | Settings | Location Rules.
 * - Fields: Field Builder with DnD, subfields, layouts and choices.
 * - Settings: group general settings and presentation.
 * - Location Rules: display rules (AND groups / OR rules).
 *
 * Manual save with PUT; dirty state; confirmation when leaving with pending changes.
 */

import { useState, useEffect, useCallback, type CSSProperties } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useParams, useNavigate } from 'react-router-dom';
import { Plus, Save, AlertCircle, Loader2, Trash2 } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Checkbox } from '@/components/ui/checkbox';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Textarea } from '@/components/ui/textarea';
import { useTranslation } from '@/hooks/useTranslation';
import { api } from '@/lib/api';
import { useToast } from '@/hooks/useToast';
import { SortableList } from '@/components/field-builder/SortableList';
import { FieldItem } from '@/components/field-builder/FieldItem';
import {
  getAllFieldTypes,
  getMaxNestingDepth,
  getFieldType,
} from '@/lib/field-registry';
import { reorderList, type FieldNode, type FieldLayout, type FieldGroupEditorData } from '@/lib/field-types';

// ---------------------------------------------------------------------------
// Tree helpers (local state)
// ---------------------------------------------------------------------------

function findFieldIndexPath(
  fields: FieldNode[],
  id: string,
): { field: FieldNode; parent: FieldNode | null; index: number } | null {
  for (let i = 0; i < fields.length; i++) {
    if (fields[i].id === id) return { field: fields[i], parent: null, index: i };
    const sub = findInSubfields(fields[i].subfields, id, fields[i]);
    if (sub) return sub;
    const lay = findInLayouts(fields[i].layouts, id, fields[i]);
    if (lay) return lay;
  }
  return null;
}

function findInSubfields(
  subfields: FieldNode[],
  id: string,
  parent: FieldNode,
): { field: FieldNode; parent: FieldNode | null; index: number } | null {
  for (let i = 0; i < subfields.length; i++) {
    if (subfields[i].id === id) return { field: subfields[i], parent, index: i };
    const deeper = findInSubfields(subfields[i].subfields, id, subfields[i]);
    if (deeper) return deeper;
    const lay = findInLayouts(subfields[i].layouts, id, subfields[i]);
    if (lay) return lay;
  }
  return null;
}

function findInLayouts(
  layouts: any[],
  id: string,
  _parent: FieldNode,
): { field: FieldNode; parent: FieldNode | null; index: number } | null {
  for (let i = 0; i < layouts.length; i++) {
    const found = findFieldIndexPath(layouts[i].fields, id);
    if (found) return found;
  }
  return null;
}

function updateFieldInTree(
  fields: FieldNode[],
  id: string,
  updater: (f: FieldNode) => FieldNode,
): FieldNode[] {
  return fields.map((f) => {
    if (f.id === id) return updater(f);
    return {
      ...f,
      subfields: updateFieldInTree(f.subfields, id, updater),
      layouts: f.layouts.map((l) => ({
        ...l,
        fields: updateFieldInTree(l.fields, id, updater),
      })),
    };
  });
}

function removeFieldFromTree(fields: FieldNode[], id: string): FieldNode[] {
  const result: FieldNode[] = [];
  for (const f of fields) {
    if (f.id === id) continue;
    result.push({
      ...f,
      subfields: removeFieldFromTree(f.subfields, id),
      layouts: f.layouts.map((l) => ({
        ...l,
        fields: removeFieldFromTree(l.fields, id),
      })),
    });
  }
  return result;
}

function fieldsToSave(list: FieldNode[]): any[] {
  return list.map((f) => ({
    id: f.id,
    parentFieldId: f.parentFieldId,
    layoutId: f.layoutId,
    name: f.name,
    fieldName: f.fieldName,
    type: f.type,
    category: f.category ?? null,
    config: f.config,
    validation: f.validation,
    conditionalLogic: f.conditionalLogic,
    sortOrder: f.sortOrder,
    isRequired: f.isRequired,
    instructions: f.instructions,
    placeholder: f.placeholder,
    wrapperWidth: f.wrapperWidth,
    wrapperClass: f.wrapperClass,
    fieldVisibility: f.fieldVisibility,
    choices: f.choices.map((c) => ({
      id: c.id,
      label: c.label,
      value: c.value,
      isDefault: c.isDefault,
      sortOrder: c.sortOrder,
    })),
    layouts: f.layouts.map((l) => ({
      id: l.id,
      name: l.name,
      label: l.label,
      display: l.display,
      min: l.min,
      max: l.max,
      sortOrder: l.sortOrder,
      fields: fieldsToSave(l.fields),
    })),
    subfields: fieldsToSave(f.subfields),
  }));
}

type FieldTarget = { parentId: string; layoutId: string | null } | null;

function addFieldToTarget(
  fields: FieldNode[],
  target: FieldTarget,
  child: FieldNode,
): FieldNode[] {
  if (!target) return [...fields, { ...child, sortOrder: fields.length }];
  return fields.map((f) => {
    if (target.layoutId) {
      if (f.layouts.some((l) => l.id === target.layoutId)) {
        return {
          ...f,
          layouts: f.layouts.map((l) =>
            l.id === target.layoutId
              ? { ...l, fields: [...l.fields, { ...child, sortOrder: l.fields.length }] }
              : { ...l, fields: addFieldToTarget(l.fields, target, child) },
          ),
          subfields: addFieldToTarget(f.subfields, target, child),
        };
      }
    } else if (f.id === target.parentId) {
      return { ...f, subfields: [...f.subfields, { ...child, sortOrder: f.subfields.length }] };
    }
    return {
      ...f,
      subfields: addFieldToTarget(f.subfields, target, child),
      layouts: f.layouts.map((l) => ({
        ...l,
        fields: addFieldToTarget(l.fields, target, child),
      })),
    };
  });
}

function cloneFieldNode(field: FieldNode): FieldNode {
  const id = crypto.randomUUID();
  const clonedLayouts = field.layouts.map((layout) => {
    const layoutId = crypto.randomUUID();
    const layoutFields = layout.fields.map((child) => ({
      ...cloneFieldNode(child),
      parentFieldId: id,
      layoutId,
    }));
    return { ...layout, id: layoutId, fields: layoutFields };
  });
  return {
    ...field,
    id,
    name: `${field.name} (copy)`,
    fieldName: `${field.fieldName}_copy`,
    subfields: field.subfields.map((subfield) => ({
      ...cloneFieldNode(subfield),
      parentFieldId: id,
    })),
    layouts: clonedLayouts,
    choices: field.choices.map((choice) => ({
      ...choice,
      id: crypto.randomUUID(),
    })),
  };
}

function reindexScope(fields: FieldNode[]): FieldNode[] {
  return fields.map((field, index) => ({ ...field, sortOrder: index }));
}

function insertAfterInTree(
  fields: FieldNode[],
  targetId: string,
  copy: FieldNode,
): { fields: FieldNode[]; done: boolean } {
  const directIndex = fields.findIndex((field) => field.id === targetId);
  if (directIndex >= 0) {
    const next = [...fields];
    next.splice(directIndex + 1, 0, copy);
    return { fields: reindexScope(next), done: true };
  }

  let done = false;
  const nextFields = fields.map((field) => {
    if (done) return field;

    const subResult = insertAfterInTree(field.subfields, targetId, copy);
    if (subResult.done) {
      done = true;
      return { ...field, subfields: subResult.fields };
    }

    const layoutFields = field.layouts.map((layout) => {
      if (done) return layout;
      const result = insertAfterInTree(layout.fields, targetId, copy);
      if (result.done) {
        done = true;
        return { ...layout, fields: result.fields };
      }
      return layout;
    });

    if (done) return { ...field, layouts: layoutFields };
    return field;
  });

  return { fields: done ? nextFields : fields, done };
}

function collectAvailableFields(fields: FieldNode[]): Array<{ fieldName: string; name: string }> {
  const result: Array<{ fieldName: string; name: string }> = [];
  const visit = (list: FieldNode[]) => {
    for (const field of list) {
      if (field.fieldName) {
        result.push({ fieldName: field.fieldName, name: field.name || field.fieldName });
      }
      visit(field.subfields);
      for (const layout of field.layouts) visit(layout.fields);
    }
  };
  visit(fields);
  return result;
}

function addLayoutToField(fields: FieldNode[], fieldId: string, layout: FieldLayout): FieldNode[] {
  return fields.map((f) => {
    if (f.id === fieldId) {
      return { ...f, layouts: [...f.layouts, layout] };
    }
    return {
      ...f,
      subfields: addLayoutToField(f.subfields, fieldId, layout),
      layouts: f.layouts.map((l) => ({
        ...l,
        fields: addLayoutToField(l.fields, fieldId, layout),
      })),
    };
  });
}

// ---------------------------------------------------------------------------
// Page
// ---------------------------------------------------------------------------

export default function FieldGroupEditor() {
  const { t } = useTranslation();
  const { uuid: id } = useParams<{ uuid: string }>();
  const isNew = id === 'new';
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const { data: groupData, isLoading } = useQuery<{ data: FieldGroupEditorData }>({
    queryKey: ['field-group', id],
    queryFn: async () => {
      const res = await api.get(`/api/v1/field-groups/${id}`);
      return res.data as { data: FieldGroupEditorData };
    },
    enabled: !!id && !isNew,
  });

  // Tipos de plugins cadastrados no backend (via field_type_extensions),
  // unidos aos 35 tipos core do FIELD_REGISTRY.
  const { data: pluginTypes = [] } = useQuery<{
    type: string;
    label: string;
    category: string;
    icon: string | null;
    description: string | null;
    configSchema: Record<string, unknown>;
    valueSchema: Record<string, unknown>;
    version: number;
    supportsConditions: boolean;
    supportsChildren: boolean;
    maxNestingDepth: number | null;
    isPluginType: boolean;
    pluginName: string | null;
  }[]>({
    queryKey: ['field-group-types'],
    queryFn: async () => {
      const res = await api.get('/api/v1/field-groups/types/list');
      return (res.data.data ?? []) as any[];
    },
  });

  // Default ContentPage fields that can be hidden when this group is applied.
  // Extensible by plugins via the backend endpoint.
  const { data: hidableDefaultFields = [] } = useQuery<Array<{ key: string; label: string; group: string; plugin?: string }>>({
    queryKey: ['field-group-hidable-default-fields'],
    queryFn: async () => {
      const res = await api.get('/api/v1/field-groups/hidden-default-fields');
      return (res.data.data ?? []) as Array<{ key: string; label: string; group: string; plugin?: string }>;
    },
  });

  const group = groupData?.data;
  const [fields, setFields] = useState<FieldNode[]>(group?.fields ?? []);
  const availableFields = collectAvailableFields(fields);
  const [draft, setDraft] = useState({
    name: '',
    slug: '',
    key: '',
    position: 'normal' as 'normal' | 'side' | 'after_title',
    style: 'standard' as 'standard' | 'seamless' | 'grouped',
    active: true,
    description: '',
    hiddenDefaultFields: [] as string[],
  });
  const [locationRules, setLocationRules] = useState<Array<Array<{ param: string; operator: string; value: string }>>>([]);
  const [dirty, setDirty] = useState(false);
  const [showTypeSelector, setShowTypeSelector] = useState(false);
  const [pendingTarget, setPendingTarget] = useState<FieldTarget>(null);
  const [activeTab, setActiveTab] = useState(isNew ? 'settings' : 'fields');

  // Keep local state in sync when query data changes
  useEffect(() => {
    if (group) {
      setFields(group.fields);
      setDraft({
        name: group.name,
        slug: group.slug,
        key: group.key,
        position: group.position,
        style: group.style,
        active: group.active,
        description: (group.meta?.description as string) ?? group.description ?? '',
        hiddenDefaultFields: Array.isArray(group.hiddenDefaultFields) ? group.hiddenDefaultFields : [],
      });
      setLocationRules(group.locationRules ?? []);
    }
  }, [group]);

  const canCreate = draft.name.trim() !== '' && draft.slug.trim() !== '' && draft.key.trim() !== '';

  // Save mutation: POST creates a new group, PUT updates an existing one.
  const saveMutation = useMutation({
    mutationFn: async () => {
      const payload = {
        name: draft.name.trim(),
        slug: draft.slug.trim(),
        key: draft.key.trim(),
        position: draft.position,
        style: draft.style,
        active: draft.active,
        locationRules,
        hiddenDefaultFields: draft.hiddenDefaultFields,
        fields: fieldsToSave(fields),
        meta: { ...group?.meta, description: draft.description },
      };
      if (isNew) {
        const res = await api.post<{ data: { id: string } }>('/api/v1/field-groups', payload);
        return res.data;
      }
      if (!group) throw new Error('No group');
      const res = await api.put(`/api/v1/field-groups/${group.id}`, payload);
      return res.data;
    },
    onSuccess: (result) => {
      setDirty(false);
      queryClient.invalidateQueries({ queryKey: ['field-groups'] });
      if (isNew) {
        toast.success(t('cms.fieldGroups.created'));
        const createdId = (result as { data?: { id?: string } } | undefined)?.data?.id;
        if (createdId) {
          queryClient.invalidateQueries({ queryKey: ['field-group', createdId] });
          navigate(`/field-groups/${createdId}`, { replace: true });
        } else {
          navigate('/field-groups');
        }
        return;
      }
      queryClient.invalidateQueries({ queryKey: ['field-group', id] });
      toast.success(t('cms.fieldGroups.updated'));
    },
    onError: () => toast.error(isNew ? t('cms.common.failedToCreate') : t('cms.common.failedToUpdate')),
  });


  const markDirty = () => setDirty(true);
  const handleSave = () => {
    if (!isNew && !dirty) return;
    if (isNew && !canCreate) return;
    saveMutation.mutate();
  };

  const handleUpdate = useCallback(
    (id: string, updater: (f: FieldNode) => FieldNode) => {
      setFields((prev) => updateFieldInTree(prev, id, updater));
      markDirty();
    },
    [],
  );

  const handleRemove = useCallback((fieldId: string) => {
    setFields((prev) => removeFieldFromTree(prev, fieldId));
    markDirty();
  }, []);

  const handleAddField = useCallback((type: string, target: FieldTarget) => {
    const def = getFieldType(type);
    const newField: FieldNode = {
      id: crypto.randomUUID(),
      fieldGroupId: group?.id ?? '',
      parentFieldId: target ? target.parentId : null,
      layoutId: target?.layoutId ?? null,
      name: def?.label ?? type,
      fieldName: `${type}_${crypto.randomUUID().slice(0, 8)}`,
      type,
      category: def?.category ?? null,
      config: def?.defaultSettings ?? {},
      validation: {},
      conditionalLogic: [],
      sortOrder: 0,
      isRequired: false,
      instructions: null,
      placeholder: null,
      wrapperWidth: null,
      wrapperClass: null,
      fieldVisibility: 'visible',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      subfields: [],
      layouts: [],
      choices: [],
    };
    setFields((prev) => addFieldToTarget(prev, target, newField));
    setPendingTarget(null);
    setShowTypeSelector(false);
    markDirty();
  }, [group?.id]);

  const handleAddSubfield = useCallback(
    (parentId: string, type?: string) => {
      if (type) {
        handleAddField(type, { parentId, layoutId: null });
        return;
      }
      setPendingTarget({ parentId, layoutId: null });
      setShowTypeSelector(true);
    },
    [handleAddField],
  );

  const handleAddLayoutField = useCallback((parentId: string, layoutId: string) => {
    setPendingTarget({ parentId, layoutId });
    setShowTypeSelector(true);
  }, []);

  const handleAddLayout = useCallback((parentId: string) => {
    setFields((prev) => {
      const target = findFieldIndexPath(prev, parentId)?.field;
      const count = target?.layouts.length ?? 0;
      const layout: FieldLayout = {
        id: crypto.randomUUID(),
        name: `layout_${count + 1}`,
        label: `Layout ${count + 1}`,
        display: 'default',
        min: null,
        max: null,
        sortOrder: count,
        fields: [],
      };
      return addLayoutToField(prev, parentId, layout);
    });
    markDirty();
  }, []);

  const handleDuplicate = useCallback((fieldId: string) => {
    const found = findFieldIndexPath(fields, fieldId);
    if (!found) return;
    const existingNames = new Set(collectAvailableFields(fields).map((f) => f.fieldName));
    let copyName = `${found.field.fieldName}_copy`;
    let counter = 2;
    while (existingNames.has(copyName)) {
      copyName = `${found.field.fieldName}_copy_${counter}`;
      counter++;
    }
    const copy = { ...cloneFieldNode(found.field), fieldName: copyName };
    setFields((prev) => insertAfterInTree(prev, fieldId, copy).fields);
    markDirty();
  }, [fields]);

  // --- Location rules handlers ---
  const addRuleGroup = () => {
    setLocationRules((prev) => [...prev, [{ param: 'content_type', operator: 'eq', value: '' }]]);
    markDirty();
  };
  const removeRuleGroup = (gi: number) => {
    setLocationRules((prev) => prev.filter((_, i) => i !== gi));
    markDirty();
  };
  const addRule = (gi: number) => {
    setLocationRules((prev) =>
      prev.map((g, i) =>
        i === gi ? [...g, { param: 'content_type', operator: 'eq', value: '' }] : g,
      ),
    );
    markDirty();
  };
  const removeRule = (gi: number, ri: number) => {
    setLocationRules((prev) =>
      prev.map((g, i) =>
        i === gi ? g.filter((_, j) => j !== ri) : g,
      ),
    );
    markDirty();
  };
  const updateRule = (gi: number, ri: number, key: 'param' | 'operator' | 'value', value: string) => {
    setLocationRules((prev) =>
      prev.map((g, i) =>
        i === gi
          ? g.map((r, j) => (j === ri ? { ...r, [key]: value } : r))
          : g,
      ),
    );
    markDirty();
  };

  // --- beforeunload warning ---
  useEffect(() => {
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      if (dirty) {
        e.preventDefault();
        e.returnValue = '';
      }
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [dirty]);

  if (!isNew && isLoading) {
    return (
      <div className="container mx-auto px-4 py-6 flex items-center justify-center min-h-[400px]">
        <Loader2 className="h-8 w-8 animate-spin" />
        <span className="ml-2">Loading...</span>
      </div>
    );
  }
  if (!isNew && !group) {
    return (
      <div className="container mx-auto px-4 py-6 text-center">
        <p className="text-muted-foreground">{t('cms.fieldGroups.noResults')}</p>
        <Button variant="outline" className="mt-4" onClick={() => navigate('/field-groups')}>
          {t('cms.fieldGroups.backToList')}
        </Button>
      </div>
    );
  }

  const handleAddTopLevelField = (type: string) => handleAddField(type, null);

  return (
    <div className="container mx-auto px-4 py-6">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-3xl font-bold">{isNew ? t('cms.fieldGroups.addNew') : group?.name}</h1>
          <p className="text-muted-foreground">{isNew ? t('cms.fieldGroups.description') : `${group?.slug} · ${group?.key}`}</p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            disabled={saveMutation.isPending || (isNew ? !canCreate : !dirty)}
            onClick={handleSave}
            className="btn-primary"
          >
            <Save className="h-4 w-4 mr-2" />
            {saveMutation.isPending ? t('cms.common.saving') : isNew ? t('cms.common.save') : dirty ? t('cms.fieldGroups.save') : t('cms.fieldGroups.saved')}
          </Button>
          <Button variant="outline" onClick={() => navigate('/field-groups')}>
            {t('cms.fieldGroups.backToList')}
          </Button>
        </div>
      </div>

      {dirty && (
        <Card className="mb-6 border-warning/50 bg-warning/10">
          <CardContent className="p-4">
            <div className="flex items-center gap-2">
              <AlertCircle className="h-5 w-5 text-warning" />
              <span className="text-sm">{t('cms.fieldGroups.unsavedChanges')}</span>
            </div>
          </CardContent>
        </Card>
      )}

      <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
        <TabsList className="w-full border-b">
          <TabsTrigger value="fields" className="flex-1 px-3 py-2 text-sm font-medium">
            {t('cms.fieldGroups.fields')}
          </TabsTrigger>
          <TabsTrigger value="settings" className="flex-1 px-3 py-2 text-sm font-medium">
            {t('cms.fieldGroups.settings')}
          </TabsTrigger>
          <TabsTrigger value="location" className="flex-1 px-3 py-2 text-sm font-medium">
            {t('cms.fieldGroups.locationRules')}
          </TabsTrigger>
        </TabsList>

        {/* Fields */}
        <TabsContent value="fields" className="p-0 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold">{t('cms.fieldGroups.fieldBuilder')}</h2>
            <Button type="button" onClick={() => { setPendingTarget(null); setShowTypeSelector(true); }}>
              <Plus className="h-4 w-4 mr-2" /> {t('cms.fieldGroups.addField')}
            </Button>
          </div>

          {fields.length === 0 && (
            <Card className="border-dashed">
              <CardContent className="p-8 text-center">
                <p className="text-muted-foreground">{t('cms.fieldGroups.noFieldsYet')}</p>
              </CardContent>
            </Card>
          )}

          <SortableList
            items={fields}
            getId={(i) => i.id}
            onReorder={(orderedIds) => {
              setFields((prev) => reorderList(prev, orderedIds).map((f, index) => ({ ...f, sortOrder: index })));
              markDirty();
            }}
            className="space-y-1"
          >
            {({ item, isDragging, style }) => (
              <div style={style as CSSProperties} className={`border rounded ${isDragging ? 'opacity-50' : ''}`}>
                <FieldItem
                  field={item}
                  depth={0}
                  maxDepth={getMaxNestingDepth(item.type) ?? 3}
                  onUpdate={(updates) => {
                    handleUpdate(item.id, () => ({ ...item, ...updates }));
                  }}
                  onDuplicate={handleDuplicate}
                  onRemove={handleRemove}
                  onAddSubfield={handleAddSubfield}
                  onAddLayout={(parentId) => handleAddLayout(parentId)}
                  onAddLayoutField={(parentId, layoutId) => handleAddLayoutField(parentId, layoutId)}
                  onReorderSubfields={() => markDirty()}
                  onReorderLayouts={() => markDirty()}
                  availableFields={availableFields}
                />
              </div>
            )}
          </SortableList>
        </TabsContent>

        {/* Settings */}
        <TabsContent value="settings" className="p-6 space-y-4">
          <Card>
            <CardHeader><CardTitle>{t('cms.fieldGroups.general')}</CardTitle></CardHeader>
            <CardContent className="space-y-3 grid sm:grid-cols-2 gap-4">
              <div className="col-span-2">
                <Label>{t('cms.fieldGroups.groupName')}</Label>
                <Input
                  value={draft.name}
                  onChange={(e) => {
                    setDraft((prev) => ({ ...prev, name: e.target.value }));
                    markDirty();
                  }}
                />
              </div>
              <div className="col-span-2">
                <Label>{t('cms.common.slug')}</Label>
                <Input
                  value={draft.slug}
                  onChange={(e) => {
                    setDraft((prev) => ({ ...prev, slug: e.target.value }));
                    markDirty();
                  }}
                />
              </div>
              <div className="col-span-2">
                <Label>{t('cms.fieldGroups.groupKey')}</Label>
                <Input
                  value={draft.key}
                  placeholder={t('cms.fieldGroups.keyExample')}
                  onChange={(e) => {
                    setDraft((prev) => ({ ...prev, key: e.target.value }));
                    markDirty();
                  }}
                />
              </div>
              <div>
                <Label>{t('cms.fieldGroups.position')}</Label>
                <Select
                  value={draft.position}
                  onValueChange={(v) => {
                    setDraft((prev) => ({ ...prev, position: v as typeof draft.position }));
                    markDirty();
                  }}
                >
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="normal">{t('cms.fieldGroups.position.normal')}</SelectItem>
                    <SelectItem value="side">{t('cms.fieldGroups.position.side')}</SelectItem>
                    <SelectItem value="after_title">{t('cms.fieldGroups.position.after_title')}</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>{t('cms.fieldGroups.style')}</Label>
                <Select
                  value={draft.style}
                  onValueChange={(v) => {
                    setDraft((prev) => ({ ...prev, style: v as typeof draft.style }));
                    markDirty();
                  }}
                >
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="standard">{t('cms.fieldGroups.style.standard')}</SelectItem>
                    <SelectItem value="seamless">{t('cms.fieldGroups.style.seamless')}</SelectItem>
                    <SelectItem value="grouped">{t('cms.fieldGroups.style.grouped')}</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <label className="flex items-center gap-2">
                <Checkbox
                  checked={draft.active}
                  onCheckedChange={(v) => {
                    setDraft((prev) => ({ ...prev, active: v === true }));
                    markDirty();
                  }}
                />
                {t('cms.common.active')}
              </label>
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle>{t('cms.fieldGroups.presentation')}</CardTitle></CardHeader>
            <CardContent className="space-y-3">
              <Label>{t('cms.common.description')}</Label>
              <Textarea
                value={draft.description}
                onChange={(e) => {
                  setDraft((prev) => ({ ...prev, description: e.target.value }));
                  markDirty();
                }}
                className="h-24"
              />
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>{t('cms.fieldGroups.hideDefaultFields')}</CardTitle>
              <p className="text-xs text-muted-foreground">{t('cms.fieldGroups.hideDefaultFieldsDescription')}</p>
            </CardHeader>
            <CardContent className="space-y-3">
              {hidableDefaultFields.length === 0 ? (
                <p className="text-xs text-muted-foreground">{t('cms.fieldGroups.noHidableFields')}</p>
              ) : (
                <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-2">
                  {hidableDefaultFields.map((field) => {
                    const isChecked = draft.hiddenDefaultFields.includes(field.key);
                    return (
                      <label
                        key={field.key}
                        className="flex items-center gap-2 border rounded p-2 hover:bg-muted/50 cursor-pointer"
                      >
                        <Checkbox
                          checked={isChecked}
                          onCheckedChange={(v) => {
                            const next = v === true
                              ? [...draft.hiddenDefaultFields, field.key]
                              : draft.hiddenDefaultFields.filter((k) => k !== field.key);
                            setDraft((prev) => ({ ...prev, hiddenDefaultFields: next }));
                            markDirty();
                          }}
                        />
                        <span className="text-sm">
                          {field.plugin ? (
                            <span className="flex items-center gap-1">
                              {field.label} <span className="text-xs text-muted-foreground">({field.plugin})</span>
                            </span>
                          ) : (
                            field.label
                          )}
                        </span>
                        {field.plugin ? (
                          <Badge variant="outline" className="ml-auto">
                            {t('fieldGroups.pluginField', { plugin: field.plugin })}
                          </Badge>
                        ) : null}
                      </label>
                    );
                  })}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Location Rules */}
        <TabsContent value="location" className="p-6 space-y-4">
          <h2 className="text-lg font-semibold">{t('cms.fieldGroups.locationRules')}</h2>
          <p className="text-sm text-muted-foreground">
            {t('cms.fieldGroups.ruleGroupsAreAnd')}
          </p>
          <div className="space-y-3">
            {locationRules.map((ruleGroup, gi) => (
              <div key={gi} className="border rounded-lg p-3 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-medium">
                    {t('fieldGroups.ruleGroup', { number: gi + 1 })}
                  </span>
                  <Button
                    type="button"
                    size="sm"
                    variant="destructive"
                    onClick={() => removeRuleGroup(gi)}
                  >
                    <Trash2 className="h-4 w-4" /> {t('cms.fieldGroups.removeGroup')}
                  </Button>
                </div>
                {ruleGroup.map((rule, ri) => (
                  <div key={ri} className="flex items-center gap-2">
                    <Select
                      value={rule.param}
                      onValueChange={(v) => updateRule(gi, ri, 'param', v)}
                    >
                      <SelectTrigger className="w-48"><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="content_type">Content Type</SelectItem>
                        <SelectItem value="content_slug">Content Slug</SelectItem>
                        <SelectItem value="taxonomy">Taxonomy</SelectItem>
                        <SelectItem value="term">Term</SelectItem>
                        <SelectItem value="user_role">User Role</SelectItem>
                        <SelectItem value="post_status">Post Status</SelectItem>
                        <SelectItem value="template">Template</SelectItem>
                      </SelectContent>
                    </Select>
                    <Select
                      value={rule.operator}
                      onValueChange={(v) => updateRule(gi, ri, 'operator', v)}
                    >
                      <SelectTrigger className="w-32"><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="eq">=</SelectItem>
                        <SelectItem value="neq">≠</SelectItem>
                      </SelectContent>
                    </Select>
                    <Input
                      value={rule.value}
                      onChange={(e) => updateRule(gi, ri, 'value', e.target.value)}
                      placeholder={t('cms.fieldGroups.value')}
                      className="flex-1"
                    />
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      onClick={() => removeRule(gi, ri)}
                    >
                      <Trash2 className="h-4 w-4 text-destructive" />
                    </Button>
                  </div>
                ))}
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => addRule(gi)}
                >
                  <Plus className="h-3 w-3 mr-1" /> {t('cms.fieldGroups.addRule')}
                </Button>
              </div>
            ))}
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={addRuleGroup}
            >
              <Plus className="h-3 w-3 mr-1" /> {t('cms.fieldGroups.addGroup')}
            </Button>
          </div>
          <p className="text-xs text-muted-foreground">
            {t('cms.fieldGroups.locationRulesSaved')}
          </p>
        </TabsContent>
      </Tabs>

      {/* Add Field Type Selector */}
      <Dialog open={showTypeSelector} onOpenChange={setShowTypeSelector}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Add Field</DialogTitle>
            <DialogDescription>Select the field type to add.</DialogDescription>
          </DialogHeader>
          <div className="p-4 space-y-2 max-h-[60vh] overflow-y-auto">
            {[
              ...getAllFieldTypes().map((def) => ({ ...def, isPluginType: false, pluginName: null as string | null })),
              ...pluginTypes.map((t) => ({
                type: t.type,
                label: t.label,
                description: t.description ?? '',
                category: t.category,
                icon: t.icon ?? undefined,
                isPluginType: true,
                pluginName: t.pluginName,
              })),
            ].map((def) => (
              <button
                key={def.type}
                disabled={def.isPluginType && !def.pluginName}
                onClick={() =>
                  pendingTarget
                    ? handleAddField(def.type, pendingTarget)
                    : handleAddTopLevelField(def.type)
                }
                className="flex w-full items-center gap-3 px-3 py-2 rounded-lg border border-transparent hover:bg-accent text-left text-sm"
              >
                <span className="w-8 text-muted-foreground">{def.type.charAt(0).toUpperCase()}</span>
                <div className="flex-1 min-w-0">
                  <div className="text-sm font-medium text-foreground truncate">{def.label}</div>
                  <div className="text-xs text-muted-foreground truncate">{def.description}</div>
                  {def.isPluginType && (
                    <div className="text-[10px] text-muted-foreground truncate">
                      Plugin: {def.pluginName}
                    </div>
                  )}
                </div>
                <Badge
                  variant={def.isPluginType ? 'outline' : 'secondary'}
                  className="text-[10px]"
                >
                  {def.category}
                </Badge>
              </button>
            ))}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowTypeSelector(false)}>
              Cancel
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
