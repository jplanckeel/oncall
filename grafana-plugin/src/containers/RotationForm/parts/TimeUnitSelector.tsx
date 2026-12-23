import React, { useMemo } from 'react';

import { Combobox, ComboboxOption } from '@grafana/ui';

import { repeatEveryPeriodToUnitName } from 'containers/RotationForm/RotationForm.helpers';
import { RepeatEveryPeriod } from 'containers/RotationForm/RotationForm.types';

interface TimeUnitSelectorProps {
  value: number;
  unit: RepeatEveryPeriod;
  maxValue: number;
  onChange: (value: number) => void;
  className?: string;
  disabled?: boolean;
}

export const TimeUnitSelector = ({ value, unit, onChange, maxValue, className, disabled }: TimeUnitSelectorProps) => {
  const handleChange = ({ value }: ComboboxOption<number>) => {
    onChange(value);
  };

  const options = useMemo<Array<ComboboxOption<number>>>(
    () =>
      Array.from(Array(maxValue + 1).keys()).map((i) => ({
        label: `${String(i)} ${
          i === 1 ? repeatEveryPeriodToUnitName[unit].slice(0, -1) : repeatEveryPeriodToUnitName[unit]
        }`,
        value: i,
      })),
    [maxValue]
  );

  return (
    <div className={className}>
      <Combobox<number> disabled={disabled} value={value} options={options} onChange={handleChange} />
    </div>
  );
};
