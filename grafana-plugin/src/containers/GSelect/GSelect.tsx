import React, { useCallback, useEffect, useMemo, useRef } from 'react';

import { cx, css } from '@emotion/css';
import { IconName } from '@grafana/data';
import { Combobox, ComboboxOption, MultiCombobox, useStyles2 } from '@grafana/ui';
import { get, isNil } from 'lodash-es';
import { observer } from 'mobx-react';

// Combobox `width` is a multiple of theme.spacing (8px): 25 => 200px, matching the historical min-width
const AUTO_WIDTH_MIN_WIDTH = 25;

type ComboboxSizeProps = { width: 'auto'; minWidth: number } | { width?: number; minWidth?: never };

interface GSelectProps<Item> {
  items: {
    [key: string]: Item;
  };
  fetchItemsFn: (query?: string) => Promise<Item[] | void>;
  fetchItemFn: (id: string) => Promise<Item | void>;
  getSearchResult: (query?: string) => Item[] | { page_size: number; count: number; results: Item[] };
  placeholder?: string;
  isLoading?: boolean;
  value?: string | string[] | null;
  // receives a string (or null when cleared) in single mode, a string[] when isMulti
  onChange: (value: string | string[] | null, item: any) => void;
  autoFocus?: boolean;
  disabled?: boolean;
  className?: string;
  displayField?: string;
  valueField?: string;
  allowClear?: boolean;
  isMulti?: boolean;
  showWarningIfEmptyValue?: boolean;
  showError?: boolean;
  nullItemName?: string;
  filterOptions?: (id: any) => boolean;
  /**
   * Plain-text label of an option (defaults to the `displayField` of the item).
   */
  getOptionLabelText?: (item: Item) => string;
  getDescription?: (item: Item) => string;
  parseDisplayName?: (label: string) => string;
  width?: number | 'auto';
  icon?: IconName;
  dataTestId?: string;
}

export const GSelect = observer(<Item,>(props: GSelectProps<Item>) => {
  const {
    autoFocus,
    allowClear = false,
    isLoading,
    placeholder = 'Choose',
    className,
    value,
    onChange,
    disabled,
    showError,
    displayField = 'display_name',
    valueField = 'id',
    isMulti = false,
    showWarningIfEmptyValue = false,
    width = null,
    icon = null,
    items: propItems,
    fetchItemFn,
    dataTestId = null,
  } = props;

  const styles = useStyles2(getGSelectStyles);

  // Keep the latest props in a ref so that the async options loader passed to Combobox keeps a stable identity
  // (Combobox debounces through it, a new function on every render would reset the debounce)
  const latestPropsRef = useRef(props);
  latestPropsRef.current = props;

  const getItemLabel = (item: Item): string => {
    const { getOptionLabelText } = latestPropsRef.current;
    if (getOptionLabelText) {
      return getOptionLabelText(item);
    }
    const label = get(item, displayField);
    return isNil(label) ? '' : String(label);
  };

  const toOption = (item: Item): ComboboxOption<string> => {
    const { getDescription } = latestPropsRef.current;
    return {
      value: get(item, valueField),
      label: getItemLabel(item),
      description: getDescription ? getDescription(item) : undefined,
    };
  };

  const searchItems = async (query: string): Promise<Item[]> => {
    const { fetchItemsFn, getSearchResult, filterOptions } = latestPropsRef.current;

    await fetchItemsFn(query);

    const searchResult = getSearchResult(query);
    let items = Array.isArray(searchResult) ? searchResult : searchResult?.results || [];
    if (filterOptions) {
      items = items.filter((item) => filterOptions(get(item, valueField)));
    }
    return items;
  };

  const loadComboboxOptions = useCallback(
    async (query: string): Promise<Array<ComboboxOption<string>>> => (await searchItems(query)).map(toOption),
    [displayField, valueField]
  );

  const onSingleChange = useCallback(
    (option: ComboboxOption<string> | null) => {
      if (option) {
        onChange(option.value, propItems[option.value]);
      } else {
        onChange(null, null);
      }
    },
    [propItems, onChange]
  );

  const onMultiChange = useCallback(
    (options: Array<ComboboxOption<string>>) => {
      onChange(
        options.map(({ value }) => value),
        options.map(({ value }) => propItems[value])
      );
    },
    [propItems, onChange]
  );

  // Combobox only needs value + label for the selected item(s). The objects are memoized on their content so that
  // MobX re-renders don't hand Combobox a new selected item on every render (it would reset the typed search).
  const singleValueLabel = (() => {
    if (isMulti || isNil(value) || !propItems[value as string]) {
      return '';
    }
    const label = getItemLabel(propItems[value as string]) || 'hidden';
    return props.parseDisplayName ? props.parseDisplayName(label) : label;
  })();

  const singleValue = useMemo<ComboboxOption<string> | null>(
    () => (isMulti || isNil(value) || value === '' ? null : { value: value as string, label: singleValueLabel }),
    [isMulti, value, singleValueLabel]
  );

  const multiValueKey = isMulti
    ? JSON.stringify(
        ((value as string[]) || [])
          .filter((id) => id in propItems)
          .map((id) => [id, getItemLabel(propItems[id])])
      )
    : '';

  const multiValue = useMemo<Array<ComboboxOption<string>>>(
    () => (multiValueKey ? JSON.parse(multiValueKey).map(([id, label]: [string, string]) => ({ value: id, label })) : []),
    [multiValueKey]
  );

  useEffect(() => {
    const values = isMulti ? value : [value];

    (values ? (values as string[]) : []).forEach((value: string) => {
      // Handle case when selected value is not retrieved by fetchItemsFn (e.g. due to pagination).
      // Then we need to retrieve a selected value fron the backend separately by id
      if (!isNil(value) && !propItems[value] && fetchItemFn) {
        fetchItemFn(value);
      }
    });
  }, [value]);

  const invalid = showError || (showWarningIfEmptyValue && !value);
  const sizeProps: ComboboxSizeProps =
    width === 'auto' ? { width: 'auto', minWidth: AUTO_WIDTH_MIN_WIDTH } : { width: width ?? undefined };

  return (
    <div className={cx(styles.root, className)} data-testid={dataTestId}>
      {isMulti ? (
        <MultiCombobox<string>
          {...sizeProps}
          autoFocus={autoFocus}
          isClearable={allowClear}
          placeholder={placeholder}
          disabled={disabled}
          loading={isLoading}
          options={loadComboboxOptions}
          value={multiValue}
          onChange={onMultiChange}
          noOptionsMessage="Not found"
          invalid={invalid}
          prefixIcon={icon ?? undefined}
        />
      ) : allowClear ? (
        <Combobox<string>
          {...sizeProps}
          autoFocus={autoFocus}
          isClearable
          placeholder={placeholder}
          disabled={disabled}
          loading={isLoading}
          options={loadComboboxOptions}
          value={singleValue}
          onChange={onSingleChange}
          noOptionsMessage="Not found"
          invalid={invalid}
          prefixIcon={icon ?? undefined}
        />
      ) : (
        <Combobox<string>
          {...sizeProps}
          autoFocus={autoFocus}
          placeholder={placeholder}
          disabled={disabled}
          loading={isLoading}
          options={loadComboboxOptions}
          value={singleValue}
          onChange={onSingleChange}
          noOptionsMessage="Not found"
          invalid={invalid}
          prefixIcon={icon ?? undefined}
        />
      )}
    </div>
  );
});

const getGSelectStyles = () => {
  return {
    root: css`
      min-width: 200px;

      & > div {
        // If not set then inner div will not benefit of min-width
        min-width: 200px;
      }
    `,
  };
};
