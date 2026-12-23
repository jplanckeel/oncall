import React, { FC, useCallback, useEffect, useMemo, useRef } from 'react';

import { ComboboxOption, MultiCombobox } from '@grafana/ui';

interface Value {
  key: { [labelField: string]: any };
  value: { [labelField: string]: any };
}

interface LabelsFilterProps {
  autoFocus: boolean;
  labelField: string;
  onLoadOptions: (search: string) => Promise<any>;
  value: Value[];
  onChange: (value: Value[]) => void;
}

export const LabelsFilterComponent: FC<LabelsFilterProps> = (props) => {
  const { autoFocus, value: propsValue, labelField: FieldName = 'name', onChange } = props;

  const wrapperRef = useRef<HTMLDivElement>(null);

  // MultiCombobox does not implement autoFocus
  useEffect(() => {
    if (autoFocus) {
      wrapperRef.current?.querySelector('input')?.focus();
    }
  }, []);

  const getOptionKey = (v: Value) => `${v.key[FieldName]} : ${v.value[FieldName]}`;

  // Combobox options only carry a string value: keep the key/value pair of every option seen so far
  const labelsByOptionKey = useRef(new Map<string, Value>());

  const latestPropsRef = useRef(props);
  latestPropsRef.current = props;

  // stable identity, Combobox debounces the calls through it
  const handleLoadOptions = useCallback(
    async (search: string): Promise<Array<ComboboxOption<string>>> => {
      const options: Value[] = await latestPropsRef.current.onLoadOptions(search);

      return options.map((v) => {
        const key = getOptionKey(v);
        labelsByOptionKey.current.set(key, v);
        return { label: key, value: key };
      });
    },
    [FieldName]
  );

  const handleChange = useCallback(
    (options: Array<ComboboxOption<string>>) => {
      onChange(options.map(({ value }) => labelsByOptionKey.current.get(value)).filter(Boolean));
    },
    [onChange]
  );

  const value = useMemo(
    () =>
      propsValue.map((v) => {
        const key = getOptionKey(v);
        labelsByOptionKey.current.set(key, v);
        return { label: key, value: key };
      }),
    [propsValue]
  );

  return (
    <div ref={wrapperRef}>
      <MultiCombobox<string>
        options={handleLoadOptions}
        value={value}
        onChange={handleChange}
        placeholder="Select labels"
      />
    </div>
  );
};
