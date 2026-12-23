import React, { FC, useCallback, useEffect, useMemo, useState } from 'react';

import { css } from '@emotion/css';
import { SelectableValue } from '@grafana/data';
import { Button, Combobox, ComboboxOption, Icon, Stack } from '@grafana/ui';
import { StackSize } from 'helpers/consts';

import { Text } from 'components/Text/Text';

interface CursorPaginationProps {
  current: string;
  onChange: (cursor: string, direction: 'prev' | 'next') => void;
  itemsPerPageOptions: Array<SelectableValue<number>>;
  itemsPerPage: number;
  onChangeItemsPerPage: (value: number) => void;
  prev: string;
  next: string;
}

export const CursorPagination: FC<CursorPaginationProps> = (props) => {
  const { current, onChange, prev, next, itemsPerPage, itemsPerPageOptions, onChangeItemsPerPage } = props;

  const [disabled, setDisabled] = useState<boolean>(false);

  useEffect(() => {
    setDisabled(false);
  }, [prev, next]);

  const options = useMemo(
    () =>
      itemsPerPageOptions
        .filter(({ value }) => value !== undefined)
        .map(({ label, value }): ComboboxOption<number> => ({ label, value })),
    [itemsPerPageOptions]
  );

  const onChangeItemsPerPageCallback = useCallback((option: ComboboxOption<number>) => {
    setDisabled(true);
    onChangeItemsPerPage(option.value);
  }, []);

  return (
    <Stack gap={StackSize.xs} justifyContent="flex-end">
      <Stack gap={StackSize.xs} alignItems="center">
        <Text
          type="secondary"
          className={css`
            width: 120px;
          `}
        >
          Items per list
        </Text>
        {/* width is a multiple of theme.spacing: 10 => 80px */}
        <Combobox<number> width={10} options={options} value={itemsPerPage} onChange={onChangeItemsPerPageCallback} />
      </Stack>
      <Stack gap={StackSize.xs} alignItems="center">
        <Button
          aria-label="previous"
          size="sm"
          variant="secondary"
          onClick={() => {
            setDisabled(true);
            onChange(prev, 'prev');
          }}
          disabled={disabled || !prev}
        >
          <Icon name="angle-left" />
        </Button>
        <Text type="secondary">{current}</Text>
        <Button
          aria-label="previous"
          size="sm"
          variant="secondary"
          onClick={() => {
            setDisabled(true);
            onChange(next, 'next');
          }}
          disabled={disabled || !next}
        >
          <Icon name="angle-right" />
        </Button>
      </Stack>
    </Stack>
  );
};
