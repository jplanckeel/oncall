import React, { useState } from 'react';

import { Combobox, ComboboxOption } from '@grafana/ui';
import { UserActions } from 'helpers/authorization/authorization';
import { observer } from 'mobx-react';

import { SILENCE_DURATION_LIST } from 'components/Policy/Policy.consts';
import { WithPermissionControlTooltip } from 'containers/WithPermissionControl/WithPermissionControlTooltip';

interface SilenceSelectProps {
  placeholder?: string;
  disabled?: boolean;

  onSelect: (value: number) => void;
}

const OPTIONS: Array<ComboboxOption<number>> = SILENCE_DURATION_LIST.map(({ value, label }) => ({
  value: Number(value),
  label: String(label),
}));

export const SilenceSelect = observer((props: SilenceSelectProps) => {
  const { placeholder = 'Silence for', disabled = false, onSelect } = props;
  // the select is an action trigger and never keeps a value: remount it after each pick so it shows the placeholder
  const [comboboxKey, setComboboxKey] = useState(0);

  return (
    <>
      {' '}
      <WithPermissionControlTooltip key="silence" userAction={UserActions.AlertGroupsWrite}>
        <Combobox<number>
          key={comboboxKey}
          disabled={disabled}
          placeholder={placeholder}
          value={null}
          onChange={({ value }) => {
            setComboboxKey((key) => key + 1);
            onSelect(value);
          }}
          options={OPTIONS}
        />
      </WithPermissionControlTooltip>
    </>
  );
});
