/**
 * DragHandle — specific handle that starts drag and drop.
 *
 * Does not make the whole panel draggable, avoiding interference with inputs,
 * buttons and expandable areas. Uses the sortable context from SortableList.
 */

import { useContext } from 'react';
import { GripVertical } from 'lucide-react';
import { SortableItemContext } from './SortableList';

interface DragHandleProps {
  id: string;
  disabled?: boolean;
  className?: string;
}

export function DragHandle({ id, disabled = false, className = '' }: DragHandleProps) {
  const context = useContext(SortableItemContext);
  const attributes = context?.attributes ?? {};
  const listeners = context?.listeners ?? {};

  return (
    <button
      data-handle-id={id}
      {...(disabled ? {} : attributes)}
      {...(disabled ? {} : listeners)}
      type="button"
      disabled={disabled}
      aria-label="Drag handle"
      data-dragging={context?.isDragging ? 'true' : 'false'}
      className={`flex items-center gap-1 cursor-grab active:cursor-grabbing rounded px-1 py-0.5 text-muted-foreground hover:text-primary transition-colors select-none ${className}`}
    >
      <GripVertical className="h-3 w-3 opacity-50" />
    </button>
  );
}
