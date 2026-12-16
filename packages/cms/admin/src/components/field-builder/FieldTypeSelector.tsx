/**
 * FieldTypeSelector — dialog para escolher o tipo de um novo Field/Subfield.
 *
 * - Pesquisa de tipos.
 * - Categorias (Basic, Choice, Content, jQuery, Relational, Layout).
 * - Nome, descrição curta e ícone por tipo.
 * - Seleção rápida.
 */

import { useState } from 'react';
import { Plus, Search, Type, ChevronDown, CheckSquare, Circle, ToggleRight, LayoutList, Image, File, Link, FileText, Images, Palette, Calendar, Clock, MapPin, User, Tag, Folder, Copy, Layout, Hash, Mail, Lock, Target } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Separator } from '@/components/ui/separator';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Button } from '@/components/ui/button';
import { getFieldTypesByCategory, FIELD_CATEGORIES, getFieldType } from '@/lib/field-registry';
import type { FieldCategory } from '@/lib/field-registry';

interface FieldTypeSelectorProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSelect: (type: string) => void;
  allowedTypes?: string[]; // se definido, restringe os tipos disponíveis
}

export function FieldTypeSelector({ open, onOpenChange, onSelect, allowedTypes }: FieldTypeSelectorProps) {
  const [search, setSearch] = useState('');

  const filteredByCategory = (category: FieldCategory) => {
    let types = getFieldTypesByCategory(category);
    if (allowedTypes?.length) types = types.filter((t) => allowedTypes.includes(t.type));
    const term = search.toLowerCase();
    return types.filter(
      (t) =>
        t.label.toLowerCase().includes(term) ||
        t.type.toLowerCase().includes(term) ||
        t.description.toLowerCase().includes(term),
    );
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl p-0 gap-0">
        <DialogHeader className="p-6 border-b">
          <DialogTitle>
            <Plus className="h-4 w-4 mr-2" /> Add Field
          </DialogTitle>
          <DialogDescription>
            Select the field type you want to add. Settings appear after selection.
          </DialogDescription>
        </DialogHeader>

        <div className="p-6">
          <div className="space-y-4">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search field types..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-10"
              />
            </div>

            <Tabs defaultValue="basic" className="w-full">
              <TabsList className="grid w-full grid-cols-6 text-xs font-medium text-muted-foreground border-b">
                {FIELD_CATEGORIES.map((cat) => {
                  const types = filteredByCategory(cat.id);
                  return (
                    <TabsTrigger key={cat.id} value={cat.id} className="px-2 py-2">
                      {cat.label} ({types.length})
                    </TabsTrigger>
                  );
                })}
              </TabsList>

              {FIELD_CATEGORIES.map((cat) => (
                <TabsContent key={cat.id} value={cat.id} className="p-0 space-y-2">
                  {filteredByCategory(cat.id).map((type) => {
                    const Icon = getFieldTypeIcon(type.icon);
                    return (
                      <button
                        key={type.type}
                        onClick={() => {
                          onSelect(type.type);
                          onOpenChange(false);
                        }}
                        className="flex w-full items-center gap-3 px-4 py-3 rounded-lg border border-transparent hover:bg-accent hover:border-accent/50 transition-colors text-left"
                      >
                        <div className="flex items-center gap-2 p-1.5 rounded bg-background border border-border">
                          <Icon className="h-5 w-5 text-muted-foreground" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="text-sm font-medium text-foreground truncate">{type.label}</div>
                          <div className="text-xs text-muted-foreground truncate">{type.description}</div>
                          <div className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider mt-1">
                            {type.type}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </TabsContent>
              ))}
            </Tabs>
          </div>
        </div>

        <DialogFooter className="p-4 border-t">
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// Lucide icon map for field type icons (string names stored in DB/registry).
const LUCIDE_ICONS: Record<string, React.ComponentType<{ className?: string }>> = {
  Type,
  ChevronDown,
  CheckSquare,
  Circle,
  ToggleRight,
  LayoutList,
  Image,
  File,
  Link,
  FileText,
  Images,
  Palette,
  Calendar,
  Clock,
  MapPin,
  User,
  Tag,
  Folder,
  Copy,
  Layout,
  Hash,
  Mail,
  Lock,
  Target,
};

function getFieldTypeIcon(name: string) {
  return LUCIDE_ICONS[name] || Plus;
}
