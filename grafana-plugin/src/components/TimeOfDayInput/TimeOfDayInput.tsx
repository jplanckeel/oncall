import React, { ComponentProps, FC, useRef } from 'react';

import { TimeOfDayPicker } from '@grafana/ui';

type TimeOfDayPickerProps = ComponentProps<typeof TimeOfDayPicker>;

const TIME_FORMAT = 'HH:mm';

/**
 * Since Grafana 13, TimeOfDayPicker only reads `value` when it mounts, so it keeps showing the old time when the value
 * changes for another reason than the user picking a time (e.g. when another timezone is selected).
 * Remount it in that case only, so that it doesn't lose the focus when the user picks a time.
 */
export const TimeOfDayInput: FC<TimeOfDayPickerProps> = ({ value, onChange, ...rest }) => {
  const time = value?.format(TIME_FORMAT);
  const displayedTime = useRef(time);
  const mountKey = useRef(0);

  if (displayedTime.current !== time) {
    displayedTime.current = time;
    mountKey.current += 1;
  }

  return (
    <TimeOfDayPicker
      {...rest}
      key={mountKey.current}
      value={value}
      onChange={(newValue) => {
        displayedTime.current = newValue?.format(TIME_FORMAT);
        onChange(newValue);
      }}
    />
  );
};
