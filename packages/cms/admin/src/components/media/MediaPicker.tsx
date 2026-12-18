'use client';

import { useState, useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ScrollArea } from '@/components/ui/scroll-area';
import { X, Loader2 } from 'lucide-react';
import { api } from '@/lib/api';
import { useTranslation } from '@/hooks/useTranslation';
import { cn } from '@/lib/utils';

export interface MediaPickerItem {
  id: string;
  url: string;
  originalFilename: string;
  mimeType: string;
  altText: string | null;
}

interface MediaPickerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  value: string | string[];
  onChange: (value: string | string[]) => void;
  multiple?: boolean;
  accept?: string; // e.g. 'image/*' or undefined for any
  label?: string;
  disabled?: boolean;
}

export function MediaPicker({
  open,
  onOpenChange,
  value,
  onChange,
  multiple = false,
  accept,
  label,
  disabled = false,
}: MediaPickerProps) {
  const { t } = useTranslation();
  const [mediaPage, setMediaPage] = useState(1);
  const mediaLimit = 24;
  const [selectedIds, setSelectedIds] = useState<Set<string>>(
    new Set(Array.isArray(value) ? value : value ? [value] : [])
  );

  const { data: mediaResponse, isLoading: isMediaLoading } = useQuery({
    queryKey: ['media-picker', mediaPage, accept],
    enabled: open,
    queryFn: async () => {
      const response = await api.get(`/api/v1/media?limit=${mediaLimit}&page=${mediaPage}`);
      return response.data as { data: MediaPickerItem[]; pagination: { page: number; limit: number; total: number; totalPages: number } };
    },
  });

  const mediaItems = mediaResponse?.data ?? [];
  const mediaPagination = mediaResponse?.pagination;

  const filteredItems = mediaItems.filter((item) => {
    if (!accept) return true;
    if (accept === 'image/*') return item.mimeType.startsWith('image/');
    return item.mimeType.includes(accept.replace('*', ''));
  });

  const imageItems = filteredItems.filter((item) => item.mimeType.startsWith('image/'));

  useEffect(() => {
    if (open) {
      setMediaPage(1);
      setSelectedIds(new Set(Array.isArray(value) ? value : value ? [value] : []));
    }
  }, [open, value]);

  const isSelected = (id: string) => selectedIds.has(id);

  const toggleSelection = (id: string) => {
    if (disabled) return;
    const next = new Set(selectedIds);
    if (next.has(id)) {
      next.delete(id);
    } else {
      if (!multiple) next.clear();
      next.add(id);
    }
    setSelectedIds(next);
  };

  const confirmSelection = () => {
    if (disabled) return;
    const next = Array.from(selectedIds);
    onChange(multiple ? next : (next[0] ?? ''));
    onOpenChange(false);
  };

  if (!open) return null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-6xl">
        <DialogHeader>
          <DialogTitle>{label ?? t('cms.media.selectMedia')}</DialogTitle>
          <DialogDescription>
            {multiple ? t('cms.media.selectMultiple') : t('cms.media.selectOne')}
          </DialogDescription>
        </DialogHeader>
        <div className="flex flex-col gap-4">
          <div className="flex items-center gap-2">
            <Input
              placeholder={t('cms.media.searchMedia')}
              className="w-full max-w-md"
              disabled={disabled}
            />
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                setSelectedIds(new Set());
              }}
              disabled={disabled || selectedIds.size === 0}
            >
              {t('cms.media.clearSelection')}
            </Button>
          </div>

          {isMediaLoading ? (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="h-8 w-8 animate-spin" />
            </div>
          ) : filteredItems.length === 0 ? (
            <p className="text-sm text-muted-foreground py-12 text-center">
              {t('cms.media.noMediaFound')}
            </p>
          ) : (
            <>
              <ScrollArea className="h-[500px] border rounded-lg">
                <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-2 p-3">
                  {imageItems.map((item) => {
                    const selected = isSelected(item.id);
                    return (
                      <button
                        type="button"
                        key={item.id}
                        onClick={() => toggleSelection(item.id)}
                        disabled={disabled}
                        className={cn(
                          'flex flex-col items-center gap-1.5 rounded-lg border p-2 transition-colors',
                          selected
                            ? 'border-primary bg-primary/10'
                            : 'border-transparent hover:border-muted-foreground/40 hover:bg-muted/50'
                        )}
                      >
                        <div className="relative w-full aspect-square overflow-hidden rounded-md bg-muted">
                          <img
                            src={item.url}
                            alt={item.altText ?? item.originalFilename}
                            className="w-full h-full object-cover"
                          />
                          {selected && (
                            <div className="absolute inset-0 bg-primary/90 flex items-center justify-center">
                              <X className="h-5 w-5 text-white" />
                            </div>
                          )}
                        </div>
                        <span className="text-xs text-truncate text-muted-foreground">
                          {item.altText ?? item.originalFilename}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </ScrollArea>
              {mediaPagination && mediaPagination.totalPages > 1 && (
                <div className="flex items-center justify-between mt-3 pt-3 border-t">
                  <p className="text-sm text-muted-foreground">
                    {t('cms.media.page')} {mediaPagination.page} {t('cms.common.of')} {mediaPagination.totalPages}
                    ({mediaPagination.total} {t('cms.media.total')})
                  </p>
                  <div className="flex gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setMediaPage((p) => Math.max(1, p - 1))}
                      disabled={mediaPagination.page <= 1}
                    >
                      {t('cms.common.previous')}
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setMediaPage((p) => Math.min(mediaPagination.totalPages, p + 1))}
                      disabled={mediaPagination.page >= mediaPagination.totalPages}
                    >
                      {t('cms.common.next')}
                    </Button>
                  </div>
                </div>
              )}
            </>
          )}
          <div className="mt-4 flex justify-end">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={disabled}
            >
              {t('cms.common.cancel')}
            </Button>
            <Button
              onClick={confirmSelection}
              disabled={disabled || selectedIds.size === 0}
            >
              {multiple ? t('cms.media.confirmSelection') : t('cms.media.confirmSelection')}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
