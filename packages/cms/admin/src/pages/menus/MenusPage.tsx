import { useMemo, useState } from 'react';
import { Plus, MoreHorizontal, Edit, Trash2, ChevronDown, ChevronRight, GripVertical, Link as LinkIcon, Home, FileText, List, Tag, Menu as MenuIcon, ArrowUp, ArrowDown } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Skeleton } from '@/components/ui/skeleton';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { useToast } from '@/hooks/useToast';
import { useConfirm } from '@/hooks/useConfirm';
import { useTranslation } from '@/hooks/useTranslation';

interface Menu {
  id: string;
  name: string;
  slug: string;
  location: string | null;
  settings: Record<string, unknown>;
  createdAt: string;
  updatedAt: string;
  itemsCount?: number;
}

interface MenuListResponse {
  data: Menu[];
  pagination: { page: number; limit: number; total: number; totalPages: number };
}

type MenuItemType = 'custom' | 'home' | 'page' | 'post' | 'content' | 'archive' | 'taxonomy';

interface MenuItem {
  id: string;
  menuId: string;
  label: string;
  url: string | null;
  itemType: MenuItemType;
  contentId: string | null;
  orderPosition: number;
  parentId: string | null;
  meta: Record<string, unknown>;
  createdAt: string;
  updatedAt: string;
  content: { id: string; title: string; slug: string; contentTypeId: string | null } | null;
  children?: MenuItem[];
}

interface MenuWithItems extends Menu {
  items: MenuItem[];
}

interface ContentOption {
  id: string;
  title: string;
  slug: string;
}

const emptyMenuForm = { name: '', slug: '', location: '' };
const emptyItemForm = { label: '', url: '', itemType: 'custom' as MenuItemType, contentId: '', parentId: '' };

const CONTENT_ITEM_TYPES: MenuItemType[] = ['page', 'post', 'content'];

function flattenForReorder(
  items: MenuItem[],
  parentId: string | null = null
): Array<{ id: string; parentId: string | null; orderPosition: number }> {
  return items.flatMap((item, index) => [
    { id: item.id, parentId, orderPosition: index },
    ...flattenForReorder(item.children ?? [], item.id),
  ]);
}

function moveAmongSiblings(items: MenuItem[], id: string, direction: -1 | 1): MenuItem[] {
  const index = items.findIndex((item) => item.id === id);

  if (index !== -1) {
    const target = index + direction;
    if (target < 0 || target >= items.length) return items;
    const next = [...items];
    [next[index], next[target]] = [next[target], next[index]];
    return next;
  }

  return items.map((item) =>
    item.children?.length
      ? { ...item, children: moveAmongSiblings(item.children, id, direction) }
      : item
  );
}

function collectDescendantIds(item: MenuItem): string[] {
  return (item.children ?? []).flatMap((child) => [child.id, ...collectDescendantIds(child)]);
}

function MenuItemRow({
  item,
  siblingsCount,
  position,
  onMove,
  onEdit,
  onDelete,
}: {
  item: MenuItem;
  siblingsCount: number;
  position: number;
  onMove: (direction: -1 | 1, itemId: string) => void;
  onEdit: (item: MenuItem) => void;
  onDelete: (item: MenuItem) => void;
}) {
  const { t } = useTranslation();
  const [expanded, setExpanded] = useState(true);
  const children = item.children ?? [];
  const hasChildren = children.length > 0;

  const typeIcons: Record<string, typeof LinkIcon> = {
    home: Home,
    page: FileText,
    post: FileText,
    content: FileText,
    archive: List,
    taxonomy: Tag,
  };
  const TypeIcon = typeIcons[item.itemType] ?? LinkIcon;

  return (
    <div className="border border-border/50 rounded-lg overflow-hidden">
      <div className="flex items-center gap-2 p-3 bg-muted/30">
        <Button
          variant="ghost"
          size="sm"
          className="h-8 w-8 p-0 text-muted-foreground"
          onClick={() => setExpanded((value) => !value)}
          disabled={!hasChildren}
          aria-label={expanded ? 'Recolher' : 'Expandir'}
        >
          {hasChildren ? (
            expanded ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />
          ) : (
            <GripVertical className="h-4 w-4 opacity-40" />
          )}
        </Button>
        <TypeIcon className="h-5 w-5 text-muted-foreground" />
        <span className="font-medium flex-1 truncate">{item.label}</span>
        {item.content && (
          <span className="text-sm text-muted-foreground max-w-[200px] truncate">{item.content.title}</span>
        )}
        <Badge variant="secondary" className="text-xs">{item.itemType}</Badge>
        <div className="flex items-center">
          <Button
            variant="ghost"
            size="sm"
            className="h-8 w-8 p-0"
            onClick={() => onMove(-1, item.id)}
            disabled={position === 0}
            aria-label={t('cms.menus.moveUp')}
          >
            <ArrowUp className="h-4 w-4" />
          </Button>
          <Button
            variant="ghost"
            size="sm"
            className="h-8 w-8 p-0"
            onClick={() => onMove(1, item.id)}
            disabled={position === siblingsCount - 1}
            aria-label={t('cms.menus.moveDown')}
          >
            <ArrowDown className="h-4 w-4" />
          </Button>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="sm" className="h-8 w-8 p-0">
                <MoreHorizontal className="h-4 w-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onClick={() => onEdit(item)}>
                <Edit className="h-4 w-4 mr-2" />
                {t('cms.common.edit')}
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => onDelete(item)} className="text-destructive">
                <Trash2 className="h-4 w-4 mr-2" />
                {t('cms.common.delete')}
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>
      {expanded && hasChildren && (
        <div className="pl-6 ml-4 border-l-2 border-muted/50 space-y-2 py-2 pr-2">
          {children.map((child, index) => (
            <MenuItemRow
              key={child.id}
              item={child}
              siblingsCount={children.length}
              position={index}
              onMove={onMove}
              onEdit={onEdit}
              onDelete={onDelete}
            />
          ))}
        </div>
      )}
    </div>
  );
}

export function MenusPage() {
  const { t } = useTranslation();
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [selectedMenu, setSelectedMenu] = useState<string | null>(null);
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const { confirm } = useConfirm();

  const [menuModalOpen, setMenuModalOpen] = useState(false);
  const [editingMenu, setEditingMenu] = useState<Menu | null>(null);
  const [menuForm, setMenuForm] = useState(emptyMenuForm);

  const [itemModalOpen, setItemModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<MenuItem | null>(null);
  const [itemForm, setItemForm] = useState(emptyItemForm);

  const { data: menusData, isLoading: menusLoading } = useQuery({
    queryKey: ['menus', page, search],
    queryFn: async () => {
      const params = new URLSearchParams({ page: page.toString(), limit: '20' });
      if (search) params.append('search', search);
      const response = await api.get(`/api/v1/menus?${params}`);
      return response.data as MenuListResponse;
    },
  });

  const { data: selectedMenuData } = useQuery({
    queryKey: ['menu-items', selectedMenu],
    queryFn: async () => {
      const response = await api.get(`/api/v1/menus/${selectedMenu}`);
      return response.data.data as MenuWithItems;
    },
    enabled: Boolean(selectedMenu),
  });

  const items = useMemo(() => selectedMenuData?.items ?? [], [selectedMenuData]);

  const { data: contentOptions = [] } = useQuery({
    queryKey: ['menu-content-options'],
    enabled: itemModalOpen && CONTENT_ITEM_TYPES.includes(itemForm.itemType),
    queryFn: async () => {
      const response = await api.get('/api/v1/content?limit=50');
      return (response.data.data ?? []) as ContentOption[];
    },
  });

  const invalidateMenus = () => {
    queryClient.invalidateQueries({ queryKey: ['menus'] });
  };

  const invalidateItems = () => {
    queryClient.invalidateQueries({ queryKey: ['menu-items', selectedMenu] });
  };

  const createMenuMutation = useMutation({
    mutationFn: (data: { name: string; slug: string; location?: string }) =>
      api.post('/api/v1/menus', data),
    onSuccess: () => {
      invalidateMenus();
      toast.success(t('cms.menus.created'));
      closeMenuModal();
    },
    onError: () => toast.error(t('cms.common.failedToCreate')),
  });

  const updateMenuMutation = useMutation({
    mutationFn: ({ id, data }: { id: string; data: { name: string; slug: string; location?: string } }) =>
      api.put(`/api/v1/menus/${id}`, data),
    onSuccess: () => {
      invalidateMenus();
      invalidateItems();
      toast.success(t('cms.menus.updated'));
      closeMenuModal();
    },
    onError: () => toast.error(t('cms.common.failedToUpdate')),
  });

  const deleteMenuMutation = useMutation({
    mutationFn: (id: string) => api.delete(`/api/v1/menus/${id}`),
    onSuccess: () => {
      invalidateMenus();
      setSelectedMenu(null);
      toast.success(t('cms.menus.deleted'));
    },
    onError: () => toast.error(t('cms.common.failedToDelete')),
  });

  const createItemMutation = useMutation({
    mutationFn: (data: Record<string, unknown>) => api.post(`/api/v1/menus/${selectedMenu}/items`, data),
    onSuccess: () => {
      invalidateItems();
      invalidateMenus();
      toast.success(t('cms.menus.itemAdded'));
      closeItemModal();
    },
    onError: () => toast.error(t('cms.menus.failedToAddItem')),
  });

  const updateItemMutation = useMutation({
    mutationFn: ({ itemId, data }: { itemId: string; data: Record<string, unknown> }) =>
      api.put(`/api/v1/menus/${selectedMenu}/items/${itemId}`, data),
    onSuccess: () => {
      invalidateItems();
      toast.success(t('cms.menus.itemUpdated'));
      closeItemModal();
    },
    onError: () => toast.error(t('cms.menus.failedToUpdateItem')),
  });

  const deleteItemMutation = useMutation({
    mutationFn: (itemId: string) => api.delete(`/api/v1/menus/${selectedMenu}/items/${itemId}`),
    onSuccess: () => {
      invalidateItems();
      invalidateMenus();
      toast.success(t('cms.menus.itemRemoved'));
    },
    onError: () => toast.error(t('cms.menus.failedToRemoveItem')),
  });

  const reorderMutation = useMutation({
    mutationFn: (payload: Array<{ id: string; parentId: string | null; orderPosition: number }>) =>
      api.post(`/api/v1/menus/${selectedMenu}/reorder`, { items: payload }),
    onSuccess: () => {
      invalidateItems();
      toast.success(t('cms.menus.orderUpdated'));
    },
    onError: () => toast.error(t('cms.menus.failedToReorder')),
  });

  function openCreateMenu() {
    setEditingMenu(null);
    setMenuForm(emptyMenuForm);
    setMenuModalOpen(true);
  }

  function openEditMenu(menu: Menu) {
    setEditingMenu(menu);
    setMenuForm({ name: menu.name, slug: menu.slug, location: menu.location ?? '' });
    setMenuModalOpen(true);
  }

  function closeMenuModal() {
    setMenuModalOpen(false);
    setEditingMenu(null);
    setMenuForm(emptyMenuForm);
  }

  function openCreateItem(parentId = '') {
    setEditingItem(null);
    setItemForm({ ...emptyItemForm, parentId });
    setItemModalOpen(true);
  }

  function openEditItem(item: MenuItem) {
    setEditingItem(item);
    setItemForm({
      label: item.label,
      url: item.url ?? '',
      itemType: item.itemType,
      contentId: item.contentId ?? '',
      parentId: item.parentId ?? '',
    });
    setItemModalOpen(true);
  }

  function closeItemModal() {
    setItemModalOpen(false);
    setEditingItem(null);
    setItemForm(emptyItemForm);
  }

  const handleMenuSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    if (!menuForm.name || !menuForm.slug) return;
    const payload = {
      name: menuForm.name,
      slug: menuForm.slug,
      location: menuForm.location || undefined,
    };
    if (editingMenu) {
      updateMenuMutation.mutate({ id: editingMenu.id, data: payload });
    } else {
      createMenuMutation.mutate(payload);
    }
  };

  const handleItemSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    if (!selectedMenu || !itemForm.label) return;

    const payload: Record<string, unknown> = {
      label: itemForm.label,
      itemType: itemForm.itemType,
    };
    if (itemForm.url.trim()) payload.url = itemForm.url.trim();
    if (CONTENT_ITEM_TYPES.includes(itemForm.itemType) && itemForm.contentId) {
      payload.contentId = itemForm.contentId;
    }
    if (itemForm.parentId) payload.parentId = itemForm.parentId;

    if (editingItem) {
      updateItemMutation.mutate({ itemId: editingItem.id, data: payload });
    } else {
      createItemMutation.mutate(payload);
    }
  };

  const handleDeleteItem = (item: MenuItem) => {
    confirm({
      title: t('cms.menus.removeItemTitle'),
      description: t('cms.menus.itemDeleteConfirm'),
      variant: 'destructive',
      onConfirm: () => deleteItemMutation.mutate(item.id),
    });
  };

  const handleMoveItem = (direction: -1 | 1, itemId: string) => {
    const next = moveAmongSiblings(items, itemId, direction);
    if (next === items) return;
    reorderMutation.mutate(flattenForReorder(next));
  };

  const parentOptions = useMemo(() => {
    const excluded = new Set(editingItem ? [editingItem.id, ...collectDescendantIds(editingItem)] : []);
    const flatten = (list: MenuItem[], depth = 0): Array<{ id: string; label: string }> =>
      list.flatMap((item) => [
        ...(excluded.has(item.id) ? [] : [{ id: item.id, label: `${'— '.repeat(depth)}${item.label}` }]),
        ...flatten(item.children ?? [], depth + 1),
      ]);
    return flatten(items);
  }, [items, editingItem]);

  return (
    <div className="container mx-auto px-4 py-6">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-3xl font-bold">Menus</h1>
          <p className="text-muted-foreground">{t('cms.menus.manage')}</p>
        </div>
        <Button onClick={openCreateMenu} className="btn btn-primary">
          <Plus className="h-4 w-4 mr-2" />
          {t('cms.menus.newMenu')}
        </Button>
      </div>

      <div className="grid gap-6 lg:grid-cols-4">
        {/* Menus List */}
        <Card className="lg:col-span-1">
          <CardHeader>
            <CardTitle className="flex items-center justify-between">
              <span className="flex items-center gap-2">
                <MenuIcon className="h-5 w-5" />
                Menus ({menusData?.pagination.total || 0})
              </span>
              <Button variant="ghost" size="sm" onClick={openCreateMenu} aria-label={t('cms.menus.newMenu')}>
                <Plus className="h-4 w-4" />
              </Button>
            </CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            <div className="p-4 border-b">
              <Input
                placeholder={t('cms.menus.searchPlaceholder')}
                value={search}
                onChange={(event) => {
                  setSearch(event.target.value);
                  setPage(1);
                }}
              />
            </div>
            <div className="divide-y">
              {menusLoading ? (
                Array.from({ length: 5 }).map((_, index) => (
                  <div key={index} className="p-4 space-y-2">
                    <Skeleton className="h-5 w-1/3" />
                    <Skeleton className="h-4 w-1/4" />
                  </div>
                ))
              ) : menusData && menusData.data.length > 0 ? (
                menusData.data.map((menu) => (
                  <div
                    key={menu.id}
                    role="button"
                    tabIndex={0}
                    onClick={() => setSelectedMenu(menu.id)}
                    onKeyDown={(event) => {
                      if (event.key === 'Enter' || event.key === ' ') setSelectedMenu(menu.id);
                    }}
                    className={`w-full p-4 text-left cursor-pointer transition-colors ${
                      selectedMenu === menu.id ? 'bg-primary/5 border-l-2 border-primary' : 'hover:bg-accent'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <p className="font-medium truncate">{menu.name}</p>
                        <p className="text-sm text-muted-foreground truncate">{menu.slug}</p>
                      </div>
                      <div className="flex items-center gap-1">
                        <Badge variant="secondary">{menu.itemsCount ?? 0}</Badge>
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button
                              variant="ghost"
                              size="sm"
                              className="h-7 w-7 p-0"
                              onClick={(event) => event.stopPropagation()}
                            >
                              <MoreHorizontal className="h-4 w-4" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuItem onClick={() => openEditMenu(menu)}>
                              <Edit className="h-4 w-4 mr-2" />
                              {t('cms.common.edit')}
                            </DropdownMenuItem>
                            <DropdownMenuItem
                              className="text-destructive"
                              onClick={() =>
                                confirm({
                                  title: t('cms.menus.deleteMenuTitle'),
                                  description: t('cms.menus.deleteConfirm'),
                                  variant: 'destructive',
                                  onConfirm: () => deleteMenuMutation.mutate(menu.id),
                                })
                              }
                            >
                              <Trash2 className="h-4 w-4 mr-2" />
                              {t('cms.common.delete')}
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </div>
                    </div>
                  </div>
                ))
              ) : (
                <p className="p-4 text-sm text-muted-foreground">{t('cms.menus.noMenuCreated')}</p>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Menu Items */}
        <Card className="lg:col-span-3">
          {selectedMenu ? (
            <>
              <CardHeader>
                <div className="flex items-center justify-between gap-2">
                  <CardTitle className="flex items-center gap-2">
                    <MenuIcon className="h-5 w-5" />
                    {selectedMenuData?.name ?? 'Items do Menu'}
                  </CardTitle>
                  <div className="flex items-center gap-2">
                    <Button variant="outline" onClick={() => selectedMenuData && openEditMenu(selectedMenuData)}>
                      <Edit className="h-4 w-4 mr-2" />
                      {t('cms.menus.edit')}
                    </Button>
                    <Button onClick={() => openCreateItem()}>
                      <Plus className="h-4 w-4 mr-2" />
                      {t('cms.menus.addItem')}
                    </Button>
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                {items.length === 0 ? (
                  <p className="text-sm text-muted-foreground py-6 text-center">
                    {t('cms.menus.noItemsYet')}
                  </p>
                ) : (
                  <div className="space-y-2">
                    {items.map((item, index) => (
                      <MenuItemRow
                        key={item.id}
                        item={item}
                        siblingsCount={items.length}
                        position={index}
                        onMove={handleMoveItem}
                        onEdit={openEditItem}
                        onDelete={handleDeleteItem}
                      />
                    ))}
                  </div>
                )}
              </CardContent>
            </>
          ) : (
            <CardContent className="p-10 text-center text-muted-foreground">
              {t('cms.menus.selectMenu')}
            </CardContent>
          )}
        </Card>
      </div>

      {/* Menu Modal */}
      <Dialog open={menuModalOpen} onOpenChange={(open) => { if (!open) closeMenuModal(); }}>
        <DialogContent className="max-w-lg p-0 gap-0">
          <DialogHeader className="p-6 border-b">
            <DialogTitle>{editingMenu ? 'Edit Menu' : 'New Menu'}</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleMenuSubmit} className="p-6 space-y-4">
              <div className="space-y-2">
                <Label htmlFor="menu-name">Name</Label>
                <Input
                  id="menu-name"
                  value={menuForm.name}
                  onChange={(event) => setMenuForm({ ...menuForm, name: event.target.value })}
                  required
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="menu-slug">Slug</Label>
                <Input
                  id="menu-slug"
                  value={menuForm.slug}
                  onChange={(event) => setMenuForm({ ...menuForm, slug: event.target.value })}
                  required
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="menu-location">Location</Label>
                <Input
                  id="menu-location"
                  value={menuForm.location}
                  onChange={(event) => setMenuForm({ ...menuForm, location: event.target.value })}
                  placeholder={t('cms.menus.locations')}
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <Button type="button" variant="outline" onClick={closeMenuModal}>
                  {t('cms.common.cancel')}
                </Button>
                <Button type="submit" disabled={createMenuMutation.isPending || updateMenuMutation.isPending}>
                  {createMenuMutation.isPending || updateMenuMutation.isPending ? t('cms.common.saving') : t('cms.common.save')}
                </Button>
              </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Menu Item Modal */}
      <Dialog open={itemModalOpen} onOpenChange={(open) => { if (!open) closeItemModal(); }}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>{editingItem ? t('cms.menus.editItem') : t('cms.menus.newItem')}</DialogTitle>
            <DialogDescription>{t('cms.menus.setLabelDestPos')}</DialogDescription>
          </DialogHeader>
          <form onSubmit={handleItemSubmit} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="item-label">Label</Label>
                <Input
                  id="item-label"
                  value={itemForm.label}
                  onChange={(event) => setItemForm({ ...itemForm, label: event.target.value })}
                  required
                />
              </div>
              <div className="space-y-2">
                <Label>Type</Label>
                <Select
                  value={itemForm.itemType}
                  onValueChange={(value) =>
                    setItemForm({ ...itemForm, itemType: value as MenuItemType, contentId: '', url: '' })
                  }
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="custom">{t('cms.menus.customLink')}</SelectItem>
                    <SelectItem value="home">{t('cms.menus.homePage')}</SelectItem>
                    <SelectItem value="page">Page</SelectItem>
                    <SelectItem value="post">Post</SelectItem>
                    <SelectItem value="content">Content</SelectItem>
                    <SelectItem value="archive">File</SelectItem>
                    <SelectItem value="taxonomy">Taxonomy</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {CONTENT_ITEM_TYPES.includes(itemForm.itemType) ? (
                <div className="space-y-2">
                  <Label>Content</Label>
                  <Select
                    value={itemForm.contentId}
                    onValueChange={(value) => setItemForm({ ...itemForm, contentId: value })}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder={t('cms.menus.selectContent')} />
                    </SelectTrigger>
                    <SelectContent>
                      {contentOptions.map((option) => (
                        <SelectItem key={option.id} value={option.id}>
                          {option.title}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              ) : itemForm.itemType === 'custom' ||
                itemForm.itemType === 'archive' ||
                itemForm.itemType === 'taxonomy' ? (
                <div className="space-y-2">
                  <Label htmlFor="item-url">URL</Label>
                  <Input
                    id="item-url"
                    value={itemForm.url}
                    onChange={(event) => setItemForm({ ...itemForm, url: event.target.value })}
                    placeholder={t('cms.menus.pathPlaceholder')}
                  />
                </div>
              ) : null}

              <div className="space-y-2">
                <Label>{t('cms.menus.parentItem')}</Label>
                <Select
                  value={itemForm.parentId || 'root'}
                  onValueChange={(value) =>
                    setItemForm({ ...itemForm, parentId: value === 'root' ? '' : value })
                  }
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="root">None (top level)</SelectItem>
                    {parentOptions.map((option) => (
                      <SelectItem key={option.id} value={option.id}>
                        {option.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <Button type="button" variant="outline" onClick={closeItemModal}>
                  {t('cms.common.cancel')}
                </Button>
                <Button type="submit" disabled={createItemMutation.isPending || updateItemMutation.isPending}>
                  {createItemMutation.isPending || updateItemMutation.isPending ? t('cms.common.saving') : t('cms.common.save')}
                </Button>
              </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Pagination */}
      {menusData && menusData.pagination.totalPages > 1 && (
        <div className="flex items-center justify-center mt-6 gap-2">
          <Button variant="outline" size="sm" onClick={() => setPage((p) => Math.max(1, p - 1))} disabled={page === 1}>
            {t('cms.common.previous')}
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => setPage((p) => Math.min(menusData.pagination.totalPages, p + 1))}
            disabled={page === menusData.pagination.totalPages}
          >
            {t('cms.common.next')}
          </Button>
        </div>
      )}
    </div>
  );
}
