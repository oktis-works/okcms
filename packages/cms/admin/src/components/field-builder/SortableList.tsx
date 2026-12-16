/**
 * SortableList — lista ordenável com drag and drop (@dnd-kit).
 *
 * Reutilizável para: fields principais, subfields, layouts e choices.
 * - Reordena dentro do mesmo escopo.
 * - Mantém IDs estáveis (nunca usa índice como ID).
 * - Chama onReorder com a sequência ordenada de IDs.
 * - Alça de arrasto específica (não trava inputs/áreas expansíveis).
 * - Acessível por teclado.
 */

import { useSortable } from '@dnd-kit/sortable';
import {
  DndContext,
  PointerSensor,
  useSensor,
  useSensors,
  DragEndEvent,
  closestCenter,
} from '@dnd-kit/core';
import { CSS } from '@dnd-kit/utilities';
import { useState } from 'react';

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
  const [activeId, setActiveId] = useState<string | null>(null);
  const sensors = useSensors(useSensor(PointerSensor));

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;

    const activeIndex = items.findIndex((i) => getId(i) === active.id);
    const overIndex = items.findIndex((i) => getId(i) === over.id);

    if (activeIndex === -1 || overIndex === -1) return;

    const reordered = Array.from(items);
    const [moved] = reordered.splice(activeIndex, 1);
    reordered.splice(Math.max(0, Math.min(overIndex, reordered.length)), 0, moved);

    onReorder(reordered.map(getId));
    setActiveId(null);
  };

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCenter}
      onDragEnd={handleDragEnd}
    >
      <div className={className} role="list">
        {items.map((item, index) => {
          const id = getId(item);
          const isDragging = activeId === id;
          const {
            attributes,
            listeners,
            setNodeRef,
            transform,
            transition,
          } = useSortable({ id, disabled });

          const style = {
            transform: CSS.Transform.toString(transform ?? null) ?? '',
            transition: transition ?? '',
          };

          return (
            <div
              key={id}
              ref={setNodeRef}
              {...attributes}
              {...listeners}
              role="listitem"
              data-sortable-id={id}
              data-index={index}
              data-dragging={isDragging ? 'true' : 'false'}
              className="relative"
            >
              {children({
                item,
                index,
                isDragging,
                style,
              })}
            </div>
          );
        })}
      </div>
    </DndContext>
  );
}
