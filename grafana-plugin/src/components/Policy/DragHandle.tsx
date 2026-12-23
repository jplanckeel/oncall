import React from 'react';

import { cx } from '@emotion/css';
import { Icon, useStyles2 } from '@grafana/ui';
import { bem } from 'styles/utils.styles';

import { useSortableItem } from 'components/SortableList/SortableItemContext';

import { getPolicyStyles } from './Policy.styles';

/** Starts dragging the SortableItem it is rendered in (mouse, or keyboard: space then arrows) */
export const DragHandle = ({ disabled }: { disabled?: boolean }) => {
  const styles = useStyles2(getPolicyStyles);
  const sortableItem = useSortableItem();

  return (
    <div
      ref={sortableItem?.handle.setActivatorNodeRef}
      {...(disabled ? {} : sortableItem?.handle.attributes)}
      {...(disabled ? {} : sortableItem?.handle.listeners)}
      aria-label="Drag to reorder"
      className={cx(styles.control, styles.handle, { [bem(styles.handle, 'disabled')]: disabled })}
    >
      <Icon name="draggabledots" />
    </div>
  );
};
