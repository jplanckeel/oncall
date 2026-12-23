import React, { CSSProperties, useCallback, useEffect, useMemo, useRef } from 'react';

import {
  closestCenter,
  DndContext,
  DragEndEvent,
  KeyboardSensor,
  PointerSensor,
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
import { cx } from '@emotion/css';
import { Stack, IconButton, useStyles2 } from '@grafana/ui';
import { arrayMoveImmutable } from 'array-move';
import { UserActions } from 'helpers/authorization/authorization';
import { bem } from 'styles/utils.styles';

import { Text } from 'components/Text/Text';
import { RemoteSelect } from 'containers/RemoteSelect/RemoteSelect';
import { ApiSchemas } from 'network/oncall-api/api.types';

import { fromPlainArray, toPlainArray } from './UserGroups.helpers';
import { getUserGroupStyles } from './UserGroups.styles';
import { Item } from './UserGroups.types';

interface UserGroupsProps {
  value: Array<Array<ApiSchemas['User']['pk']>>;
  onChange: (value: Array<Array<ApiSchemas['User']['pk']>>) => void;
  isMultipleGroups: boolean;
  renderUser: (id: string) => React.ReactElement;
  showError?: boolean;
  disabled?: boolean;
}

// Dropping an item on the "Add user group" entry moves it to a new group
const NEW_GROUP_KEY = 'new-group';

export const UserGroups = (props: UserGroupsProps) => {
  const styles = useStyles2(getUserGroupStyles);
  const { value, onChange, isMultipleGroups, renderUser, showError, disabled } = props;

  const handleAddUserGroup = useCallback(() => {
    onChange([...value, []]);
  }, [value]);

  const handleDeleteUser = (index: number) => {
    const newGroups = [...value];
    let k = -1;
    for (let i = 0; i < value.length; i++) {
      k++;
      const users = value[i];
      for (let j = 0; j < users.length; j++) {
        k++;

        if (k === index) {
          newGroups[i] = newGroups[i].filter((_item, itemIndex) => itemIndex !== j);
          onChange(newGroups.filter((group) => group.length));
          return;
        }
      }
    }
  };

  const handleUserAdd = useCallback(
    (pk: ApiSchemas['User']['pk']) => {
      if (!pk) {
        return;
      }

      const newGroups = [...value];
      let lastGroup = newGroups[newGroups.length - 1];
      if (!isMultipleGroups || (lastGroup && !lastGroup.length)) {
        if (!lastGroup) {
          lastGroup = [];
          newGroups.push(lastGroup);
        }
        lastGroup.push(pk);
      } else {
        newGroups.push([pk]);
      }

      onChange(newGroups);
    },
    [value]
  );

  const items = useMemo(() => toPlainArray(value), [value]);

  const onSortEnd = useCallback(
    ({ oldIndex, newIndex }: { oldIndex: number; newIndex: number }) => {
      const newPlainArray = arrayMoveImmutable(items, oldIndex, newIndex);

      onChange(fromPlainArray(newPlainArray, newIndex > items.length));
    },
    [items]
  );

  const getDeleteItemHandler = (index: number) => {
    return () => {
      handleDeleteUser(index);
    };
  };

  const renderItem = (item: Item, index: number, sortable: SortableRenderProps) => (
    <li className={styles.user} ref={sortable.setNodeRef} style={sortable.style}>
      {renderUser(item.data)}
      {!disabled && (
        <div className={styles.userButtons}>
          <Stack>
            <IconButton
              aria-label="Remove"
              className={styles.icon}
              name="trash-alt"
              onClick={getDeleteItemHandler(index)}
            />
            <IconButton
              aria-label="Drag to reorder"
              className={cx('icon')}
              name="draggabledots"
              ref={sortable.setActivatorNodeRef}
              {...sortable.handleProps}
            />
          </Stack>
        </div>
      )}
    </li>
  );

  return (
    <div className={styles.root}>
      <Stack direction="column">
        {!disabled && (
          <RemoteSelect
            key={items.length}
            showSearch
            placeholder="Add user"
            href={`/users/?permission=${UserActions.NotificationsRead.permission}&filters=true`}
            value={null}
            onChange={handleUserAdd}
            showError={showError}
            maxMenuHeight={150}
            requiredUserAction={UserActions.UserSettingsWrite}
          />
        )}
        <SortableList
          renderItem={renderItem}
          items={items}
          onSortEnd={onSortEnd}
          handleAddGroup={handleAddUserGroup}
          isMultipleGroups={isMultipleGroups}
          allowCreate={!disabled}
        />
      </Stack>
    </div>
  );
};

interface SortableRenderProps {
  setNodeRef: (node: HTMLElement | null) => void;
  setActivatorNodeRef: (node: HTMLElement | null) => void;
  style: CSSProperties;
  handleProps: Record<string, unknown>;
}

interface SortableEntryProps {
  id: string;
  disabled?: boolean;
  children: (sortable: SortableRenderProps) => React.ReactElement;
}

const SortableEntry = ({ id, disabled, children }: SortableEntryProps) => {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({
    id,
    // the "Add user group" entry can't be dragged but can be dropped on
    disabled: disabled ? { draggable: true, droppable: false } : false,
  });

  return children({
    setNodeRef,
    setActivatorNodeRef,
    style: { transform: CSS.Translate.toString(transform), transition, zIndex: isDragging ? 1 : undefined },
    handleProps: { ...attributes, ...listeners },
  });
};

interface SortableListProps {
  items: Item[];
  onSortEnd: (event: { oldIndex: number; newIndex: number }) => void;
  handleAddGroup: () => void;
  isMultipleGroups: boolean;
  renderItem: (item: Item, index: number, sortable: SortableRenderProps) => React.ReactElement;
  allowCreate?: boolean;
}

const SortableList = ({
  items,
  onSortEnd,
  handleAddGroup,
  isMultipleGroups,
  renderItem,
  allowCreate,
}: SortableListProps) => {
  const listRef = useRef<HTMLUListElement>();
  const styles = useStyles2(getUserGroupStyles);
  const sensors = useSensors(
    useSensor(PointerSensor),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  const showNewGroup = allowCreate && isMultipleGroups && items[items.length - 1]?.type === 'item';
  const ids = useMemo(
    () => [...items.map((item) => item.key), ...(showNewGroup ? [NEW_GROUP_KEY] : [])],
    [items, showNewGroup]
  );

  useEffect(() => {
    const container = listRef.current;

    container.scroll({
      left: 0,
      top: container.scrollHeight,
      behavior: 'smooth',
    });
  }, [items]);

  const handleDragEnd = ({ active, over }: DragEndEvent) => {
    if (!over || active.id === over.id) {
      return;
    }
    const oldIndex = ids.indexOf(String(active.id));
    // an index past the last item tells onSortEnd to create a new group
    const newIndex = over.id === NEW_GROUP_KEY ? items.length + 1 : ids.indexOf(String(over.id));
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
      <SortableContext items={ids} strategy={verticalListSortingStrategy}>
        <ul className={styles.groups} ref={listRef}>
          {items.map((item, index) =>
            item.type === 'item' ? (
              <SortableEntry key={item.key} id={item.key}>
                {(sortable) => renderItem(item, index, sortable)}
              </SortableEntry>
            ) : isMultipleGroups ? (
              <SortableEntry key={item.key} id={item.key}>
                {(sortable) => (
                  <li className={styles.separator} ref={sortable.setNodeRef} style={sortable.style}>
                    <Text type="secondary">{item.data.name}</Text>
                  </li>
                )}
              </SortableEntry>
            ) : null
          )}
          {showNewGroup && (
            <SortableEntry key={NEW_GROUP_KEY} id={NEW_GROUP_KEY} disabled>
              {(sortable) => (
                <li
                  ref={sortable.setNodeRef}
                  onClick={handleAddGroup}
                  className={cx(styles.separator, { [bem(styles.separator, 'clickable')]: true })}
                >
                  <Text type="primary">+ Add user group</Text>
                </li>
              )}
            </SortableEntry>
          )}
        </ul>
      </SortableContext>
    </DndContext>
  );
};
