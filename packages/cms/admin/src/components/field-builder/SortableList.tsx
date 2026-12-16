/**
 * SortableList — sortable list with drag and drop (@dnd-kit).
 *
 * Reusable for: main fields, subfields, layouts and choices.
 * - Reorders within the same scope.
 * - Keeps stable IDs (never uses the index as ID).
 * - Calls onReorder with the ordered ID sequence.
 * - Exposes drag handle listeners through context (DragHandle only).
 * - Supports keyboard reordering.
 */

import {
  SortableContext,
  useSortable,
  verticalListSortingStrategy,
  sortableKeyboardCoordinates,
} from '@dnd-kit/sortable';
import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
  DragEndEvent,
} from '@dnd-kit/core';
import { CSS } from '@dnd-kit/utilities';
import { createContext } from 'react';

export interface SortableHandleContextValue {
  attributes: Record<string, unknown>;
  listeners: Record<string, unknown> | undefined;
  isDragging: boolean;
}

export const SortableItemContext = createContext<SortableHandleContextValue | null>(null);

interface SortableRowProps {
  id: string;
  disabled: boolean;
  children: (state: {
    isDragging: boolean;
    style: { transform: string; transition: string };
  }) => React.ReactNode;
}

function SortableRow({ id, disabled, children }: SortableRowProps) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id,
    disabled,
  });

  const style = {
    transform: CSS.Transform.toString(transform ?? null) ?? '',
    transition: transition ?? '',
  };

  return (
    <div
      ref={setNodeRef}
      role="listitem"
      data-sortable-id={id}
      data-dragging={isDragging ? 'true' : 'false'}
      className="relative"
    >
      <SortableItemContext.Provider
        value={{
          attributes: attributes as unknown as Record<string, unknown>,
          listeners: listeners as unknown as Record<string, unknown> | undefined,
          isDragging,
        }}
      >
        {children({ isDragging, style })}
      </SortableItemContext.Provider>
    </div>
  );
}

interface SortableListProps<Item> {
  items: Item[];
  getId: (item: Item) => string;
  onReorder: (orderedIds: string[]) => void;
  children: (props: {
    item: Item;
    index: number;
    isDragging: boolean;
    style: { transform: string; transition: string };
  }) => React.ReactNode;
  disabled?: boolean;
  className?: string;
}

export function SortableList<Item>({
  items,
  getId,
  onReorder,
  children,
  disabled = false,
  className = '',
}: SortableListProps<Item>) {
  const sensors = useSensors(
    useSensor(PointerSensor),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;

    const activeIndex = items.findIndex((item) => getId(item) === active.id);
    const overIndex = items.findIndex((item) => getId(item) === over.id);

    if (activeIndex === -1 || overIndex === -1) return;

    const reordered = Array.from(items);
    const [moved] = reordered.splice(activeIndex, 1);
    reordered.splice(Math.max(0, Math.min(overIndex, reordered.length)), 0, moved);

    onReorder(reordered.map(getId));
  };

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCenter}
      onDragEnd={handleDragEnd}
    >
      <SortableContext items={items.map(getId)} strategy={verticalListSortingStrategy}>
        <div className={className} role="list">
          {items.map((item, index) => {
            const id = getId(item);
            return (
              <SortableRow key={id} id={id} disabled={disabled}>
                {({ isDragging, style }) =>
                  children({
                    item,
                    index,
                    isDragging,
                    style,
                  })
                }
              </SortableRow>
            );
          })}
        </div>
      </SortableContext>
    </DndContext>
  );
}
