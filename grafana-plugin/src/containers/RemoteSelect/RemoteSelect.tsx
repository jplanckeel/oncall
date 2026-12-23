import React, { useCallback, useEffect, useMemo, useReducer, useRef, useState } from 'react';

import { Combobox, ComboboxOption, MultiCombobox } from '@grafana/ui';
import { UserAction, generateMissingPermissionMessage } from 'helpers/authorization/authorization';
import { inject, observer } from 'mobx-react';

import { makeRequest, isNetworkError } from 'network/network';

type RemoteValue = string | number | boolean | null;

interface RemoteSelectProps {
  autoFocus?: boolean;
  href: string;
  value: string | string[] | number | number[] | boolean | null;
  onChange: (value: any, item: any) => void;
  fieldToShow?: string;
  // plain-text label of an option, defaults to `option[fieldToShow]`
  getFieldToShow?: (item: any) => string;
  valueField?: string;
  placeholder?: string;
  className?: string;
  disabled?: boolean;
  // Combobox is always searchable, kept for API compatibility
  showSearch?: boolean;
  allowClear?: boolean;
  isMulti?: boolean;
  // Combobox opens on click / typing only, kept for API compatibility
  openMenuOnFocus?: boolean;
  showError?: boolean;
  // Combobox manages its own menu height, kept for API compatibility
  maxMenuHeight?: number;
  requiredUserAction?: UserAction;
  predefinedOptions?: any[];
}

interface RemoteOption {
  // Combobox only accepts string | number values: raw values (that may be booleans or null) are encoded as JSON
  key: string;
  label: string;
  value: RemoteValue;
  data: any;
}

// JSON keeps `1`, `"1"`, `true` and `null` distinct
const toKey = (value: RemoteValue): string => JSON.stringify(value ?? null);

function mergeOptions(oldOptions: RemoteOption[], newOptions: RemoteOption[]) {
  const existingKeys = oldOptions.map((o) => o.key);
  const addedOptions = newOptions.filter(({ key }) => !existingKeys.includes(key));
  // keep the same reference when nothing is added so that the selected value(s) stay referentially stable
  return addedOptions.length ? oldOptions.concat(addedOptions) : oldOptions;
}

const toComboboxOption = ({ key, label }: RemoteOption): ComboboxOption<string> => ({ value: key, label });

export const RemoteSelect = inject('store')(
  observer((props: RemoteSelectProps) => {
    const {
      autoFocus,
      fieldToShow = 'display_name',
      getFieldToShow,
      valueField = 'value',
      isMulti = false,
      placeholder = 'Choose',
      className,
      value: propValue,
      onChange,
      disabled,
      href,
      allowClear,
      showError,
      requiredUserAction,
      predefinedOptions,
    } = props;

    const [noOptionsMessage, setNoOptionsMessage] = useState<string>('No options found');

    const getOptions = (data: any[]): RemoteOption[] => {
      return data.map((option: any) => ({
        key: toKey(option[valueField]),
        value: option[valueField],
        label: String((getFieldToShow ? getFieldToShow(option) : option[fieldToShow]) ?? ''),
        data: option,
      }));
    };

    // cache of every option seen so far, used to display the label of the selected value(s)
    const [options, setOptions] = useReducer(mergeOptions, getOptions(predefinedOptions || []));

    const fetchOptions = async (query: string): Promise<RemoteOption[]> => {
      try {
        const data = await makeRequest(href, { params: { search: query } });
        const newOptions = getOptions(data.results || data);
        setOptions(newOptions);
        return newOptions;
      } catch (e) {
        if (isNetworkError(e) && e.response.status === 403 && requiredUserAction) {
          setNoOptionsMessage(generateMissingPermissionMessage(requiredUserAction));
        }
        return [];
      }
    };

    // stable identity, Combobox debounces the calls through it
    const fetchOptionsRef = useRef(fetchOptions);
    fetchOptionsRef.current = fetchOptions;
    const loadOptions = useCallback(
      async (query: string) => (await fetchOptionsRef.current(query)).map(toComboboxOption),
      []
    );

    const wrapperRef = useRef<HTMLDivElement>(null);

    // MultiCombobox does not implement autoFocus
    useEffect(() => {
      if (autoFocus && isMulti) {
        wrapperRef.current?.querySelector('input')?.focus();
      }
    }, []);

    // Combobox loads async options only when opened: preload them so the label of the selected value is known
    useEffect(() => {
      fetchOptions('');
    }, [href]);

    const findOption = (key: string) => options.find((option) => option.key === key);

    const onSingleChange = useCallback(
      (option: ComboboxOption<string> | null) => {
        const selected = option ? findOption(option.value) : undefined;
        onChange(selected ? selected.value : null, selected?.data);
      },
      [onChange, options]
    );

    const onMultiChange = useCallback(
      (selectedOptions: Array<ComboboxOption<string>>) => {
        const selected = selectedOptions.map(({ value }) => findOption(value)).filter(Boolean);

        onChange(
          selected.map((option) => option.value),
          selected.map((option) => option.data)
        );
      },
      [onChange, options]
    );

    const multiValue = useMemo(() => {
      if (!isMulti || !Array.isArray(propValue)) {
        return [];
      }
      return (propValue as RemoteValue[])
        .map((value) => findOption(toKey(value)))
        .filter(Boolean)
        .map(toComboboxOption);
    }, [isMulti, propValue, options]);

    const singleOption = isMulti || propValue === undefined ? undefined : findOption(toKey(propValue as RemoteValue));
    // memoized on content: a new object on each render would make Combobox reset the typed search
    const singleValue = useMemo(
      () => (singleOption ? toComboboxOption(singleOption) : null),
      [singleOption?.key, singleOption?.label]
    );

    const commonProps = {
      autoFocus,
      disabled,
      placeholder,
      options: loadOptions,
      noOptionsMessage,
      invalid: showError,
    };

    return (
      <div className={className} ref={wrapperRef}>
        {isMulti ? (
          <MultiCombobox<string> {...commonProps} value={multiValue} onChange={onMultiChange} />
        ) : allowClear ? (
          <Combobox<string> {...commonProps} isClearable value={singleValue} onChange={onSingleChange} />
        ) : (
          <Combobox<string> {...commonProps} value={singleValue} onChange={onSingleChange} />
        )}
      </div>
    );
  })
);
