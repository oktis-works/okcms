'use client';

import { useState, useEffect } from 'react';
import { Plus, Trash2, ArrowUp, ArrowDown, Edit2, X, Check } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { api } from '@/lib/api';
import { useToast } from '@/hooks/useToast';
import { useBlockRegistry, registerBlock } from '@/hooks/useBlockRegistry';
import { type BlockTypeDefinition } from '@/lib/blocks/registry';
import { useTranslation } from '@/hooks/useTranslation';

interface Block {
  id: string;
  name: string;
  type: string;
  content: Record<string, unknown>;
  orderPosition: number;
}

interface BlocksEditorProps {
  contentId: string;
  blocks: Block[];
  onBlocksChange: (blocks: Block[]) => void;
}

export function BlocksEditor({ contentId, blocks, onBlocksChange }: BlocksEditorProps) {
  const { t } = useTranslation();
  const { toast } = useToast();
  const { blockTypes, getBlock, hasBlock, refresh } = useBlockRegistry();
  const [localBlocks, setLocalBlocks] = useState<Block[]>(blocks);
  const [isAdding, setIsAdding] = useState(false);
  const [deletedIds, setDeletedIds] = useState<string[]>([]);
  const [newFieldKey, setNewFieldKey] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editData, setEditData] = useState<{ name: string; type: string; content: Record<string, unknown> } | null>(null);

  useEffect(() => {
    setLocalBlocks(blocks);
  }, [blocks]);

  // Sync with registry when it changes
  useEffect(() => {
    refresh();
  }, [refresh]);

  const addBlock = (type: string) => {
    const blockType = getBlock(type);
    const newBlock: Block = {
      id: `temp-${crypto.randomUUID()}`,
      orderPosition: localBlocks.length,
      name: blockType?.label || type,
      type,
      content: Object.fromEntries((blockType?.fields ?? []).map((field) => [field.name, field.defaultValue ?? ''])),
    };
    setLocalBlocks(prev => [...prev, newBlock]);
    setIsAdding(false);
  };

  const updateBlock = (id: string, updates: Partial<Block>) => {
    setLocalBlocks(prev => prev.map(b => b.id === id ? { ...b, ...updates } : b));
  };

  const deleteBlock = (id: string) => {
    if (!id.startsWith('temp-')) {
      setDeletedIds(prev => [...prev, id]);
    }
    setLocalBlocks(prev => prev.filter(b => b.id !== id));
  };

  const moveBlock = (id: string, direction: 'up' | 'down') => {
    setLocalBlocks(prev => {
      const idx = prev.findIndex(b => b.id === id);
      if (idx === -1) return prev;
      const targetIdx = direction === 'up' ? idx - 1 : idx + 1;
      if (targetIdx < 0 || targetIdx >= prev.length) return prev;
      const newBlocks = [...prev];
      [newBlocks[idx], newBlocks[targetIdx]] = [newBlocks[targetIdx], newBlocks[idx]];
      return newBlocks.map((block, position) => ({ ...block, orderPosition: position }));
    });
  };

  const saveBlocks = async () => {
    try {
      for (const id of deletedIds) {
        await api.delete(`/api/v1/blocks/${id}`);
      }

      const saved: Block[] = [];
      for (const block of localBlocks) {
        const payload = {
          contentId,
          name: block.name,
          type: block.type,
          content: block.content,
          orderPosition: block.orderPosition,
        };

        if (block.id.startsWith('temp-')) {
          const response = await api.post('/api/v1/blocks', payload);
          saved.push({ ...block, id: response.data.data.id });
        } else {
          await api.put(`/api/v1/blocks/${block.id}`, payload);
          saved.push(block);
        }
      }

      setLocalBlocks(saved);
      setDeletedIds([]);
      onBlocksChange(saved);
      toast.success(t('blocks.saved'));
    } catch (error) {
      toast.error(t('blocks.failedToSave'));
      console.error(error);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Plus className="h-4 w-4" />
            {t('blocks.contentBlocks')}
          </CardTitle>
        </CardHeader>
        {isAdding ? (
          <div className="flex flex-col gap-2">
            <Select
              value=""
              onValueChange={(v) => addBlock(v)}
            >
              <SelectTrigger>
                <SelectValue placeholder={t('blocks.placeholder.addBlock')} />
              </SelectTrigger>
              <SelectContent>
                {blockTypes.map(bt => (
                  <SelectItem key={bt.type} value={bt.type}>
                    {bt.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Button variant="outline" size="sm" onClick={() => setIsAdding(false)}>
              {t('common.cancel')}
            </Button>
          </div>
        ) : (
          <Button
            variant="outline"
            size="sm"
            onClick={() => setIsAdding(true)}
            disabled={blockTypes.length === 0}
            title={blockTypes.length === 0 ? t('blocks.noTypes') : undefined}
          >
            <Plus className="h-4 w-4 mr-1" />
            {t('blocks.addBlock')}
          </Button>
        )}
      </div>

      <div className="space-y-3">
        {localBlocks.map((block, index) => {
          const blockDef = getBlock(block.type);
          return (
            <Card key={block.id} className="border-l-2 border-l-blue-500">
              <CardContent className="p-3 sm:p-4">
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center gap-2">
                    <Badge variant="secondary" className="text-xs">
                      {block.type}
                    </Badge>
                    {editingId === block.id ? (
                      <Input
                        value={editData?.name || block.name}
                        onChange={(e) => setEditData({ ...editData!, name: e.target.value })}
                        className="text-sm font-medium bg-transparent border-none focus:ring-0"
                        autoFocus
                      />
                    ) : (
                      <span className="font-medium">{block.name}</span>
                    )}
                  </div>
                  <div className="flex gap-1">
                    {editingId === block.id ? (
                      <>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => {
                            updateBlock(block.id, {
                              name: editData?.name ?? block.name,
                              content: editData?.content ?? block.content,
                            });
                            setEditData(null);
                            setEditingId(null);
                          }}
                          aria-label={t('blocks.saveChanges')}
                        >
                          <Check className="h-4 w-4 text-green-600" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => {
                            setEditData(null);
                            setEditingId(null);
                          }}
                          aria-label={t('blocks.cancelEditing')}
                        >
                          <X className="h-4 w-4" />
                        </Button>
                      </>
                    ) : (
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => {
                          setEditData({ name: block.name, type: block.type, content: block.content });
                          setEditingId(block.id);
                        }}
                        aria-label={t('blocks.editBlock')}
                      >
                        <Edit2 className="h-4 w-4" />
                      </Button>
                    )}
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => moveBlock(block.id, 'up')}
                      disabled={index === 0}
                      aria-label={t('blocks.moveUp')}
                    >
                      <ArrowUp className="h-3 w-3" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => moveBlock(block.id, 'down')}
                      disabled={index === localBlocks.length - 1}
                      aria-label={t('blocks.moveDown')}
                    >
                      <ArrowDown className="h-3 w-3" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => deleteBlock(block.id)}
                      className="text-red-500 hover:text-red-700"
                      aria-label={t('blocks.deleteBlock')}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </div>

                {/* Block fields */}
                <div className="space-y-2">
                  {block.content && Object.entries(block.content).map(([key, value]) => {
                    const fieldDef = blockDef?.fields?.find(f => f.name === key);
                    return (
                      <div key={key} className="flex items-start gap-2">
                        <span className="text-xs text-muted-foreground w-24">
                          {fieldDef?.label ?? key}:
                        </span>
                        {editingId === block.id ? (
                          <Input
                            value={String(value)}
                            onChange={(e) => {
                              setEditData({
                                ...editData!,
                                content: { ...editData!.content, [key]: e.target.value },
                              });
                            }}
                            className="text-xs border-none focus:ring-0 bg-transparent flex-1"
                            placeholder={fieldDef?.config?.placeholder as string | undefined}
                          />
                        ) : (
                          <span className="text-xs">{String(value)}</span>
                        )}
                      </div>
                    );
                  })}
                  {editingId === block.id && (
                    <div className="flex items-start gap-2 pt-2">
                      <span className="text-xs text-muted-foreground w-24">{t('blocks.newField')}</span>
                      <Input
                        placeholder={t('blocks.fieldName')}
                        className="text-xs flex-1"
                        value={newFieldKey}
                        onChange={(e) => setNewFieldKey(e.target.value)}
                      />
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          const key = newFieldKey.trim();
                          if (!key) return;
                          setEditData(prev =>
                            prev ? { ...prev, content: { ...prev.content, [key]: '' } } : prev
                          );
                          setNewFieldKey('');
                        }}
                      >
                        {t('common.add')}
                      </Button>
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>

      {localBlocks.length === 0 && (
        <div className="text-center py-8 text-muted-foreground">
          <p>{t('blocks.noBlocks')}</p>
          <p className="text-sm">{t('blocks.placeholder.addBlock')}</p>
        </div>
      )}

      <div className="flex justify-end pt-4">
        <Button onClick={saveBlocks} disabled={localBlocks.length === 0}>
          {t('blocks.saveBlocks')}
        </Button>
      </div>
    </div>
  );
}