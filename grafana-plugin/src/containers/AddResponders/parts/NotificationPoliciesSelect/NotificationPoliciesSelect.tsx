import React, { FC } from 'react';

import { SelectableValue } from '@grafana/data';
import { ActionMeta, Combobox, ComboboxOption } from '@grafana/ui';

import { NotificationPolicyValue } from 'containers/AddResponders/AddResponders.types';

type Props = {
  disabled?: boolean;
  important: boolean;
  onChange: (value: SelectableValue<number>, actionMeta: ActionMeta) => void;
};

const OPTIONS: Array<ComboboxOption<number>> = [
  {
    value: NotificationPolicyValue.Default,
    label: 'Default',
    description: 'Use "Default notification rules" from users personal settings',
  },
  {
    value: NotificationPolicyValue.Important,
    label: 'Important',
    description: 'Use "Important notification rules" from users personal settings',
  },
];

export const NotificationPoliciesSelect: FC<Props> = ({ disabled = false, important, onChange }) => (
  <Combobox<number>
    width={19}
    value={Number(important)}
    options={OPTIONS}
    // keep the (option, actionMeta) signature expected by the callers (former Select API)
    onChange={(option) => onChange(option, { action: 'select-option', option })}
    disabled={disabled}
  />
);
