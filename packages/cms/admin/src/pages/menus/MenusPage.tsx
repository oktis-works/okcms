import { useEffect, useState } from 'react';
import { Plus, Search, MoreHorizontal, Edit, Trash2, GripVertical, ChevronRight, Link as LinkIcon, Home, FileText, List, Tag, Menu as MenuIcon } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { useToast } from '@/hooks/useToast';
import { useConfirm } from '@/hooks/useConfirm';

interface Menu {
  id: string;
  name: string;
  slug: string;
  location: string | null;
  settings: Record<string, unknown>;
  createdAt: string;
  updatedAt: string;
  _count?: { items: number };
}

interface MenuListResponse {
  data: Menu[];
  pagination: { page: number; limit: number; total: number; totalPages: number };
}

interface MenuItem {
  id: string;
  menuId: string;
  label: string;
  url: string | null;
  itemType: 'custom' | 'home' | 'page' | 'post' | 'content' | 'archive' | 'taxonomy';
  contentId: string | null;
  orderPosition: number;
  parentId: string | null;
  meta: Record<string, unknown>;
  createdAt: string;
  updatedAt: string;
  content: { id: string; title: string; slug: string } | null;
  children?: MenuItem[];
}

export function MenusPage() {
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [selectedMenu, setSelectedMenu] = useState<string | null>(null);
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const { confirm } = useConfirm();

  const { data: menusData, isLoading: menusLoading } = useQuery({
    queryKey: ['menus', page, search],
    queryFn: async () => {
      const params = new URLSearchParams({ page: page.toString(), limit: '20' });
      if (search) params.append('search', search);
      const response = await api.get(`/api/v1/menus?${params}`);
      return response.data as MenuListResponse;
    },
  });

  const { data: menuItemsData } = useQuery({
    queryKey: ['menu-items', selectedMenu],
    queryFn: async () => {
      if (!selectedMenu) return { data: [] };
      const response = await api.get(`/api/v1/menus/${selectedMenu}`);
      return response.data as { data: { items: MenuItem[] } };
    },
    enabled: !!selectedMenu,
  });

  const createMenuMutation = useMutation({
    mutationFn: (data: { name: string; slug: string; location?: string }) => api.post('/api/v1/menus', data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['menus'] });
      toast.success('Menu criado');
    },
    onError: () => toast.error('Erro ao criar'),
  });

  const createItemMutation = useMutation({
    mutationFn: (data: { menuId: string; label: string; url?: string; itemType: string; contentId?: string; parentId?: string }) =>
      api.post(`/api/v1/menus/${data.menuId}/items`, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['menu-items', selectedMenu] });
      toast.success('Item adicionado');
    },
    onError: () => toast.error('Erro ao adicionar'),
  });

  const reorderMutation = useMutation({
    mutationFn: (data: { menuId: string; items: Array<{ id: string; parentId: string | null; orderPosition: number }> }) =>
      api.post(`/api/v1/menus/${data.menuId}/reorder`, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['menu-items', selectedMenu] });
      toast.success('Ordem atualizada');
    },
    onError: () => toast.error('Erro ao reordenar'),
  });

  const deleteMenuMutation = useMutation({
    mutationFn: (id: string) => api.delete(`/api/v1/menus/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['menus'] });
      setSelectedMenu(null);
      toast.success('Menu excluído');
    },
    onError: () => toast.error('Erro ao excluir'),
  });

  const [showCreateMenu, setShowCreateMenu] = useState(false);
  const [showCreateItem, setShowCreateItem] = useState(false);
  const [menuForm, setMenuForm] = useState({ name: '', slug: '', location: '' });
  const [itemForm, setItemForm] = useState({ label: '', url: '', itemType: 'custom', contentId: '', parentId: '' });

  const handleMenuSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (menuForm.name && menuForm.slug) {
      createMenuMutation.mutate(menuForm);
      setShowCreateMenu(false);
      setMenuForm({ name: '', slug: '', location: '' });
    }
  };

  const handleItemSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (itemForm.label && selectedMenu) {
      createItemMutation.mutate({ ...itemForm, menuId: selectedMenu });
      setShowCreateItem(false);
      setItemForm({ label: '', url: '', itemType: 'custom', contentId: '', parentId: '' });
    }
  };

  return (
    <div className="container mx-auto px-4 py-6">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-3xl font-bold">Menus</h1>
          <p className="text-muted-foreground">Gerencie os menus de navegação</p>
        </div>
        <Button onClick={() => setShowCreateMenu(true)} className="btn btn-primary">
          <Plus className="h-4 w-4 mr-2" />
          Novo Menu
        </Button>
      </div>

      <div className="grid gap-6 lg:grid-cols-4">
        {/* Menus List */}
        <Card className="lg:col-span-1">
          <CardHeader>
            <CardTitle className="flex items-center justify-between">
              <MenuIcon className="h-5 w-5" />
              Menus ({menusData?.pagination.total || 0})
              <Button variant="ghost" size="icon" onClick={() => setShowCreateMenu(true)}>
                <Plus className="h-4 w-4" />
              </Button>
            </CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            <div className="p-4 border-b">
              <Input
                placeholder="Buscar..."
                value={search}
                onChange={e => { setSearch(e.target.value); setPage(1); }}
                className="mb-4"
              />
            </div>
            <div className="divide-y">
              {menusLoading ? (
                Array.from({ length: 5 }).map((_, i) => (
                  <div key={i} className="p-4 animate-pulse">
                    <div className="h-5 bg-muted rounded w-1/3" />
                    <div className="h-4 bg-muted rounded w-1/4 mt-2" />
                  </div>
                ))
              ) : menusData?.data.map(menu => (
                <button
                  key={menu.id}
                  onClick={() => setSelectedMenu(menu.id)}
                  className={`w-full p-4 text-left transition-colors ${
                    selectedMenu === menu.id ? 'bg-primary/5 border-l-2 border-primary' : 'hover:bg-accent'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="font-medium">{menu.name}</p>
                      <p className="text-sm text-muted-foreground">{menu.slug}</p>
                    </div>
                    <Badge variant="secondary">{menu._count?.items || 0} itens</Badge>
                  </div>
                </button>
              ))}
            </div>
          </CardContent>
        </Card>

        {/* Menu Items */}
        {selectedMenu && (
          <Card className="lg:col-span-3">
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle className="flex items-center gap-2">
                  <MenuIcon className="h-5 w-5" />
                  Itens do Menu
                </CardTitle>
                <Button onClick={() => setShowCreateItem(true)}>
                  <Plus className="h-4 w-4 mr-2" />
                  Adicionar Item
                </Button>
              </div>
            </CardHeader>
            <CardContent>
              <div className="overflow-hidden">
                <SortableMenuItems
                  items={(menuItemsData?.data as { items?: MenuItem[] } | undefined)?.items || []}
                  onReorder={items => reorderMutation.mutate({ menuId: selectedMenu!, items })}
                />
              </div>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}

function SortableMenuItems({ items, onReorder }: { items: MenuItem[]; onReorder: (items: Array<{ id: string; parentId: string | null; orderPosition: number }>) => void }) {
  const [localItems, setLocalItems] = useState(items);

  useEffect(() => {
    setLocalItems(items);
  }, [items]);

  const handleReorder = (newItems: typeof localItems) => {
    setLocalItems(newItems);
    onReorder(newItems.map((item, index) => ({
      id: item.id,
      parentId: item.parentId,
      orderPosition: index,
    })));
  };

  // Simplified - would use @dnd-kit or react-beautiful-dnd in production
  return (
    <div className="space-y-2">
      {localItems.map((item, index) => (
        <MenuItemRow
          key={item.id}
          item={item}
          index={index}
          items={localItems}
          onMove={(newItems) => handleReorder(newItems)}
        />
      ))}
    </div>
  );
}

function MenuItemRow({ item, index, items, onMove }: { item: MenuItem; index: number; items: MenuItem[]; onMove: (items: MenuItem[]) => void }) {
  const [expanded, setExpanded] = useState(false);
  const children = items.filter(i => i.parentId === item.id);
  const parent = item.parentId ? items.find(i => i.id === item.parentId) : null;

  const getTypeIcon = (type: string) => {
    switch (type) {
      case 'home': return Home;
      case 'page': return FileText;
      case 'post': return FileText;
      case 'archive': return List;
      case 'taxonomy': return Tag;
      default: return LinkIcon;
    }
  };

  const TypeIcon = getTypeIcon(item.itemType);

  return (
    <div className="border border-border/50 rounded-lg overflow-hidden">
      <div className="flex items-center gap-2 p-3 bg-muted/30">
        <Button variant="ghost" size="icon" className="h-8 w-8 p-0 text-muted-foreground hover:text-foreground" onClick={() => setExpanded(!expanded)}>
          <GripVertical className="h-5 w-5" />
        </Button>
        <TypeIcon className="h-5 w-5 text-muted-foreground" />
        <span className="font-medium flex-1 truncate">{item.label}</span>
        <Badge variant="secondary" className="text-xs">{item.itemType}</Badge>
        {item.content && (
          <span className="text-sm text-muted-foreground max-w-[200px] truncate">{item.content.title}</span>
        )}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon" className="h-8 w-8 p-0">
              <MoreHorizontal className="h-4 w-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem onClick={() => { /* edit */ }}>
              <Edit className="h-4 w-4 mr-2" />
              Editar
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => { if (confirm('Excluir?')) { /* delete */ } }} className="text-destructive">
              <Trash2 className="h-4 w-4 mr-2" />
              Excluir
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
      {expanded && children.length > 0 && (
        <div className="pl-12 border-l-2 border-muted/50 ml-4">
          {children.map(child => (
            <MenuItemRow key={child.id} item={child} index={0} items={items} onMove={onMove} />
          ))}
        </div>
      )}
    </div>
  );
}