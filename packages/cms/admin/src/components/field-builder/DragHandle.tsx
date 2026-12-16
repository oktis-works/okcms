/**
 * DragHandle — alça específica para iniciar arrastar e soltar.
 *
 * Não torna o painel inteiro arrastável, evitando interferir com inputs,
 * botões e áreas expansíveis. Usa cursor de arrasto.
 */

import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { GripVertical } from 'lucide-react';
import { useState } from 'react';

interface DragHandleProps {
  id: string;
  disabled?: boolean;
  className?: string;
}

export function DragHandle({ id, disabled = false, className = '' }: DragHandleProps) {
  const [isDragging, setIsDragging] = useState(false);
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
    <button
      ref={setNodeRef}
      {...attributes}
      {...listeners}
      type="button"
      aria-label="Drag handle"
      data-dragging={isDragging ? 'true' : 'false'}
      className={`flex items-center gap-1 cursor-grab active:cursor-grabbing rounded px-1 py-0.5 text-muted-foreground hover:text-primary transition-colors select-none ${className}`}
      style={style}
      onMouseEnter={() => setIsDragging(true)}
      onMouseLeave={() => setIsDragging(false)}
    >
      <GripVertical className="h-3 w-3 opacity-50" />
    </button>
  );
}
