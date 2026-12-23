import { createContext, CSSProperties, useContext } from 'react';

import { useSortable } from '@dnd-kit/sortable';

type UseSortableResult = ReturnType<typeof useSortable>;

export interface SortableItemContextValue {
  setNodeRef: (node: HTMLElement | null) => void;
  style: CSSProperties;
  handle: {
    setActivatorNodeRef: (node: HTMLElement | null) => void;
    attributes: UseSortableResult['attributes'];
    listeners: UseSortableResult['listeners'];
  };
}

export const SortableItemContext = createContext<SortableItemContextValue | undefined>(undefined);

/** Gives access to the sortable item the component is rendered in, if any (used by Timeline.Item and DragHandle) */
export const useSortableItem = () => useContext(SortableItemContext);
