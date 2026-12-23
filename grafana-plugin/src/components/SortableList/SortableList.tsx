import React, { ReactNode } from 'react';

import {
  closestCenter,
  DndContext,
  DragEndEvent,
  KeyboardSensor,
  PointerSensor,
  UniqueIdentifier,
  useSensor,
  useSensors,
} from '@dnd-kit/core';
import { restrictToVerticalAxis } from '@dnd-kit/modifiers';
import {
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';

import { Timeline } from 'components/Timeline/Timeline';

import { SortableItemContext, SortableItemContextValue } from './SortableItemContext';

export interface SortEndEvent {
  oldIndex: number;
  newIndex: number;
}

interface SortableListProps {
  /** ids of the sortable items, in display order */
  items: UniqueIdentifier[];
  onSortEnd: (event: SortEndEvent) => void;
  className?: string;
  children: ReactNode;
}

/**
 * Vertical sortable list rendered as a Timeline. Sortable entries are wrapped in a SortableItem, other children
 * (e.g. an "add step" item) are rendered as is. Items are dragged with their DragHandle, with the mouse or the
 * keyboard (space to pick up, arrows to move, space to drop).
 */
export const SortableList = ({ items, onSortEnd, className, children }: SortableListProps) => {
  const sensors = useSensors(
    useSensor(PointerSensor),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  const handleDragEnd = ({ active, over }: DragEndEvent) => {
    if (!over || active.id === over.id) {
      return;
    }
    const oldIndex = items.indexOf(active.id);
    const newIndex = items.indexOf(over.id);
    if (oldIndex !== -1 && newIndex !== -1) {
      onSortEnd({ oldIndex, newIndex });
    }
  };

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCenter}
      modifiers={[restrictToVerticalAxis]}
      onDragEnd={handleDragEnd}
    >
      <SortableContext items={items} strategy={verticalListSortingStrategy}>
        <Timeline className={className}>{children}</Timeline>
      </SortableContext>
    </DndContext>
  );
};

interface SortableItemProps {
  id: UniqueIdentifier;
  disabled?: boolean;
  children: ReactNode;
}

/**
 * Makes its content sortable inside a SortableList. It renders no DOM element: the Timeline.Item rendered by its
 * content is the moving node, and the DragHandle rendered by its content starts the drag.
 */
export const SortableItem = ({ id, disabled, children }: SortableItemProps) => {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({
    id,
    disabled,
  });

  const value: SortableItemContextValue = {
    setNodeRef,
    style: {
      transform: CSS.Translate.toString(transform),
      transition,
      position: 'relative',
      zIndex: isDragging ? 1 : undefined,
    },
    handle: { setActivatorNodeRef, attributes, listeners },
  };

  return <SortableItemContext.Provider value={value}>{children}</SortableItemContext.Provider>;
};
