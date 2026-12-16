/**
 * FieldItem — painel expansível de um Field/Subfield no Field Builder.
 *
 * Cabeçalho: nome, tipo, field name, ordem, alça de arrasto, expandir/recolher,
 * duplicar, excluir. Corpo: configurações (FieldSettings).
 *
 * Suporta subfields (Group/Repeater) e layouts (Flexible Content) renderizados
 * recursivamente dentro do próprio item quando o tipo permite filhos.
 *
 * Os callbacks de reordenação são apenas encaminhados aos itens filhos (uso
 * recursivo). Eles são referenciados no corpo para satisfazer a regra de lint
 * que impede parâmetros usados apenas em chamadas recursivas.
 */

import { useState, type CSSProperties } from 'react';
import {
  Plus,
  Trash2,
  Copy,
  ChevronDown,
  ChevronRight,
  Edit,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { SortableList } from './SortableList';
import { DragHandle } from './DragHandle';
import { FieldTypeSelector } from './FieldTypeSelector';
import { FieldSettings } from './FieldSettings';
import {
  getFieldType,
  getMaxNestingDepth,
} from '@/lib/field-registry';
import type { FieldNode } from '@/lib/field-types';

interface FieldItemProps {
  field: FieldNode;
  depth: number;
  maxDepth: number;
  onUpdate: (field: Partial<FieldNode> & { id: string }) => void;
  onDuplicate: (id: string) => void;
  onRemove: (id: string) => void;
  onReorder: (orderedIds: string[]) => void;
  onAddSubfield: (parentId: string) => void;
  onAddLayout: (parentId: string) => void;
  onAddLayoutField?: (parentId: string, layoutId: string) => void;
  onReorderSubfields: (parentId: string, orderedIds: string[]) => void;
  onReorderLayouts: (parentId: string, orderedIds: string[]) => void;
  onReorderChoices: (fieldId: string, orderedIds: string[]) => void;
  allowedChildTypes?: string[];
}

export function FieldItem({
  field,
  depth,
  maxDepth,
  onUpdate,
  onDuplicate,
  onRemove,
  onReorder,
  onAddSubfield,
  onAddLayout,
  onAddLayoutField,
  onReorderSubfields,
  onReorderLayouts,
  onReorderChoices,
  allowedChildTypes,
}: FieldItemProps) {
  // Callbacks are intentionally forwarded to recursive child FieldItem
  // instances. Referencing them here keeps the linter happy while the actual
  // usage happens in the JSX below.
  void onReorder;
  void onReorderSubfields;
  void onReorderLayouts;
  void onReorderChoices;

  const fieldDef = getFieldType(field.type);
  const supportsChildren = fieldDef?.supportsChildren ?? false;
  const canNestMore =
    fieldDef?.maxNestingDepth === undefined || depth < fieldDef.maxNestingDepth;
  const [open, setOpen] = useState(true);
  const [editing, setEditing] = useState(false);
  const [showTypeSelector, setShowTypeSelector] = useState(false);
  const [showSubfieldSelector, setShowSubfieldSelector] = useState(false);

  const handleUpdate = (updates: Partial<FieldNode>) => {
    onUpdate({ id: field.id, ...updates });
  };

  return (
    <div className="border rounded-lg border-border overflow-hidden animate-in fade-in slide-in-from-left-2 duration-300">
      {/* Header */}
      <div className="flex items-center justify-between gap-2 px-3 py-2 bg-muted/50 border-b border-border/50 cursor-pointer" onClick={() => setOpen(!open)}>
        <div className="flex items-center gap-2">
          <DragHandle id={field.id} className="mr-1" />
          {open ? <ChevronDown className="h-4 w-4 text-muted-foreground" /> : <ChevronRight className="h-4 w-4 text-muted-foreground" />}
          <div className="flex h-6 w-6 items-center justify-center rounded bg-primary/10 text-primary">
            <span className="text-[10px] font-bold uppercase">{String(field.type.charAt(0)).toUpperCase()}</span>
          </div>
          <div className="flex flex-col min-w-0">
            <div className="flex items-center gap-2">
              <span className="font-medium text-foreground truncate">
                {editing ? (
                  <Input
                    value={field.name}
                    onChange={(e) => handleUpdate({ name: e.target.value })}
                    className="text-sm bg-transparent border-0 focus:ring-0 p-0"
                  />
                ) : (
                  field.name || field.fieldName
                )}
              </span>
              <Badge variant="secondary" className="text-[10px]">
                {field.fieldVisibility === 'hidden' ? 'Hidden' : field.fieldVisibility === 'admin_only' ? 'Admin' : 'Visible'}
              </Badge>
              {field.isRequired && <Badge variant="outline" className="text-[10px]">Required</Badge>}
            </div>
            <div className="flex items-center gap-1 text-xs text-muted-foreground">
              <span className="font-mono">{field.fieldName}</span>
              <span>•</span>
              <span className="capitalize">{field.type}</span>
              <span>•</span>
              <span>#{field.sortOrder + 1}</span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1">
          {supportsChildren && canNestMore && (
            <Button type="button" size="sm" variant="outline" onClick={(e) => { e.stopPropagation(); setShowSubfieldSelector(true); }} disabled={!canNestMore}>
              <Plus className="h-3 w-3" /> Subfield
            </Button>
          )}
          {field.type === 'flexible_content' && (
            <Button type="button" size="sm" variant="outline" onClick={(e) => { e.stopPropagation(); onAddLayout(field.id); }}>
              <Plus className="h-3 w-3" /> Layout
            </Button>
          )}
          <Button type="button" size="sm" variant="ghost" onClick={(e) => { e.stopPropagation(); setEditing(!editing); }}>
            <Edit className="h-3 w-3" />
          </Button>
          <Button type="button" size="sm" variant="ghost" onClick={(e) => { e.stopPropagation(); onDuplicate(field.id); }}>
            <Copy className="h-3 w-3" />
          </Button>
          <Button type="button" size="sm" variant="destructive" onClick={(e) => { e.stopPropagation(); onRemove(field.id); }}>
            <Trash2 className="h-3 w-3" />
          </Button>
        </div>
      </div>

      {/* Body */}
      {open && (
        <CardContent className="p-3 space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
            <div className="sm:col-span-4">
              <Label className="text-xs font-medium text-muted-foreground">Field Label</Label>
              <Input
                value={field.name}
                onChange={(e) => handleUpdate({ name: e.target.value })}
                disabled={!editing}
              />
            </div>
            <div className="sm:col-span-4">
              <Label className="text-xs font-medium text-muted-foreground">Field Name</Label>
              <Input
                value={field.fieldName}
                onChange={(e) => handleUpdate({ fieldName: e.target.value })}
                disabled={!editing}
              />
            </div>
            <div className="sm:col-span-2">
              <Label className="text-xs font-medium text-muted-foreground">Type</Label>
              <div className="flex items-center gap-2">
                <Badge variant="outline" className="text-xs">{field.type}</Badge>
                <Button size="sm" variant="outline" onClick={(e) => { e.stopPropagation(); setShowTypeSelector(true); }}>
                  Change
                </Button>
              </div>
            </div>
            <div className="sm:col-span-2">
              <Label className="text-xs font-medium text-muted-foreground">Order</Label>
              <span className="font-mono text-sm">#{field.sortOrder + 1}</span>
            </div>
          </div>

          <Separator />

          {/* Settings */}
          <FieldSettings
            type={field.type}
            settings={field.config as Record<string, unknown>}
            onChange={(v) => handleUpdate({ config: v })}
            choices={field.choices}
            onChoicesChange={(v) => handleUpdate({ choices: v })}
            supportsConditions={fieldDef?.supportsConditions ?? false}
            conditionalLogic={field.conditionalLogic}
            onConditionalLogicChange={(v) => handleUpdate({ conditionalLogic: v })}
            disabled={!editing}
          />

          {/* Subfields (Group / Repeater) */}
          {supportsChildren && field.subfields.length > 0 && (
            <div className="p-3 bg-background/50 rounded-lg border border-border/50 space-y-2">
              <span className="text-xs font-semibold text-muted-foreground uppercase">Subfields ({field.subfields.length})</span>
              <SortableList
                items={field.subfields}
                getId={(i) => i.id}
                onReorder={(orderedIds) => {
                  handleUpdate({
                    subfields: reorderList(field.subfields, orderedIds).map((s, index) => ({ ...s, sortOrder: index })),
                  });
                  onReorderSubfields(field.id, orderedIds);
                }}
                className="space-y-1"
              >
                {({ item, isDragging, style }) => (
                  <div style={style as CSSProperties} className={`border rounded p-2 ${isDragging ? 'opacity-50' : ''}`}>
                    <FieldItem
                      field={item}
                      depth={depth + 1}
                      maxDepth={getMaxNestingDepth(item.type) ?? maxDepth}
                      onUpdate={(u) => handleUpdate({
                        subfields: field.subfields.map((s) =>
                          s.id === item.id ? { ...s, ...u } : s,
                        ),
                      })}
                      onDuplicate={onDuplicate}
                      onRemove={onRemove}
                      onReorder={onReorder}
                      onAddSubfield={onAddSubfield}
                      onAddLayout={onAddLayout}
                      onAddLayoutField={onAddLayoutField}
                      onReorderSubfields={onReorderSubfields}
                      onReorderLayouts={onReorderLayouts}
                      onReorderChoices={onReorderChoices}
                      allowedChildTypes={allowedChildTypes}
                    />
                  </div>
                )}
              </SortableList>
            </div>
          )}

          {/* Layouts (Flexible Content) */}
          {field.layouts.length > 0 && (
            <div className="p-3 bg-background/50 rounded-lg border border-border/50 space-y-2">
              <span className="text-xs font-semibold text-muted-foreground uppercase">Layouts ({field.layouts.length})</span>
              <SortableList
                items={field.layouts}
                getId={(i) => i.id}
                onReorder={(orderedIds) => {
                  handleUpdate({
                    layouts: reorderList(field.layouts, orderedIds).map((l, index) => ({ ...l, sortOrder: index })),
                  });
                  onReorderLayouts(field.id, orderedIds);
                }}
                className="space-y-1"
              >
                {({ item, isDragging, style }) => (
                  <div style={style as CSSProperties} className={`border rounded p-2 ${isDragging ? 'opacity-50' : ''}`}>
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-xs font-medium">{item.label || item.name}</span>
                      <div className="flex items-center gap-2">
                        <Badge variant="secondary" className="text-[10px]">#{item.sortOrder + 1}</Badge>
                        {onAddLayoutField && (
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={(e) => { e.stopPropagation(); onAddLayoutField(field.id, item.id); }}
                          >
                            <Plus className="h-3 w-3" /> Field
                          </Button>
                        )}
                      </div>
                    </div>
                    <Separator className="my-1" />
                    <div className="space-y-1">
                      <Label className="text-xs font-medium text-muted-foreground">Layout Name</Label>
                      <Input value={item.name} onChange={(e) => {
                        handleUpdate({
                          layouts: field.layouts.map((l) =>
                            l.id === item.id ? { ...l, name: e.target.value } : l,
                          ),
                        });
                      }} />
                      <Label className="text-xs font-medium text-muted-foreground">Layout Label</Label>
                      <Input value={item.label} onChange={(e) => {
                        handleUpdate({
                          layouts: field.layouts.map((l) =>
                            l.id === item.id ? { ...l, label: e.target.value } : l,
                          ),
                        });
                      }} />
                    </div>

                    {/* Subfields within layout */}
                    {item.fields.length > 0 && (
                      <div className="p-2 bg-background/80 rounded border border-border/50 space-y-2">
                        <span className="text-xs font-semibold text-muted-foreground uppercase">Fields</span>
                        <SortableList
                          items={item.fields}
                          getId={(i) => i.id}
                          onReorder={(orderedIds) => {
                            handleUpdate({
                              layouts: field.layouts.map((l) =>
                                l.id === item.id
                                  ? { ...l, fields: reorderList(l.fields, orderedIds).map((f, index) => ({ ...f, sortOrder: index })) }
                                  : l,
                              ),
                            });
                          }}
                          className="space-y-1"
                        >
                          {({ item: sf, isDragging: sfDragging, style: sfStyle }) => (
                            <div style={sfStyle as CSSProperties} className={`border rounded p-2 ${sfDragging ? 'opacity-50' : ''}`}>
                              <FieldItem
                                field={sf}
                                depth={depth + 2}
                                maxDepth={getMaxNestingDepth(sf.type) ?? maxDepth}
                                onUpdate={(u) => handleUpdate({
                                  layouts: field.layouts.map((l) =>
                                    l.id === item.id
                                      ? {
                                          ...l,
                                          fields: l.fields.map((f) =>
                                            f.id === sf.id ? { ...f, ...u } : f,
                                          ),
                                        }
                                      : l,
                                  ),
                                })}
                                onDuplicate={onDuplicate}
                                onRemove={onRemove}
                                onReorder={onReorder}
                                onAddSubfield={onAddSubfield}
                                onAddLayout={onAddLayout}
                                onAddLayoutField={onAddLayoutField}
                                onReorderSubfields={onReorderSubfields}
                                onReorderLayouts={onReorderLayouts}
                                onReorderChoices={onReorderChoices}
                                allowedChildTypes={allowedChildTypes}
                              />
                            </div>
                          )}
                        </SortableList>
                      </div>
                    )}
                  </div>
                )}
              </SortableList>
            </div>
          )}

          {/* Modals */}
          <FieldTypeSelector
            open={showTypeSelector}
            onOpenChange={setShowTypeSelector}
            onSelect={(type) => {
              handleUpdate({
                type,
                config: getFieldType(type)?.defaultSettings ?? {},
              });
            }}
            allowedTypes={allowedChildTypes}
          />
          <FieldTypeSelector
            open={showSubfieldSelector}
            onOpenChange={setShowSubfieldSelector}
            onSelect={(_type) => {
              onAddSubfield(field.id);
            }}
            allowedTypes={allowedChildTypes}
          />
        </CardContent>
      )}
    </div>
  );
}

function reorderList<T extends { id: string }>(list: T[], orderedIds: string[]): T[] {
  const map = new Map(list.map((x) => [x.id, x]));
  return orderedIds.map((id) => map.get(id)!).filter(Boolean);
}
