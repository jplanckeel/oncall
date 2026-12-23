import React, { useEffect, useReducer } from 'react';

import { Combobox, ComboboxOption, Stack } from '@grafana/ui';
import { OnCallAGStatus, StackSize } from 'helpers/consts';
import { observer } from 'mobx-react';
import { Controller, useFormContext } from 'react-hook-form';

import { Text } from 'components/Text/Text';
import { ApiSchemas } from 'network/oncall-api/api.types';
import { useCurrentIntegration } from 'pages/integration/OutgoingTab/OutgoingTab.hooks';
import { useStore } from 'state/useStore';

import { ServiceNowHelper } from './ServiceNowConfig.helpers';

export interface ServiceNowStatusMapping {
  [OnCallAGStatus.Firing]?: string;
  [OnCallAGStatus.Resolved]?: string;
  [OnCallAGStatus.Silenced]?: string;
  [OnCallAGStatus.Acknowledged]?: string;
}

type ServiceNowStatusId = string | number;

export interface ServiceNowFormFields {
  additional_settings: ApiSchemas['AlertReceiveChannel']['additional_settings'];
}

export const ServiceNowStatusSection: React.FC = observer(() => {
  const { control, setValue, getValues } = useFormContext<ServiceNowFormFields>();

  const [, forceUpdate] = useReducer((x) => x + 1, 0);

  const { alertReceiveChannelStore } = useStore();
  const currentIntegration = useCurrentIntegration();
  const { id } = currentIntegration;

  useEffect(() => {
    (async () => {
      await alertReceiveChannelStore.fetchServiceNowStatusList({ id });
      forceUpdate();
    })();
  }, []);

  // ServiceNow status ids are passed through untouched: stored as [label, id] in state_mapping
  const renderStatusCombobox = (action: OnCallAGStatus, field: { value?: unknown[] | null; onBlur: () => void }) => {
    const options: Array<ComboboxOption<ServiceNowStatusId>> = ServiceNowHelper.getAvailableStatusOptions({
      getValues,
      currentAction: action,
      alertReceiveChannelStore,
    }).map(({ label, value }) => ({ label, value }));
    const currentValue = field.value?.[1];

    return (
      <Combobox<ServiceNowStatusId>
        isClearable
        placeholder="Not Selected"
        onBlur={field.onBlur}
        value={typeof currentValue === 'string' || typeof currentValue === 'number' ? currentValue : null}
        options={options}
        onChange={(option) => {
          setValue(`additional_settings.state_mapping.${action}`, option ? [option.label, option.value] : null);
          forceUpdate();
        }}
      />
    );
  };

  return (
    <Stack direction="column" gap={StackSize.md}>
      <Stack gap={StackSize.xs} alignItems="center">
        <Text type="primary" strong>
          Status Mapping
        </Text>
      </Stack>

      <table className={'filter-table'}>
        <thead>
          <tr>
            <th>
              <Text type="primary">OnCall Alert group status</Text>
            </th>
            <th>
              <Text type="primary">ServiceNow incident status</Text>
            </th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td>Firing</td>

            <td>
              <Controller
                name={'additional_settings.state_mapping.firing'}
                control={control}
                render={({ field }) => renderStatusCombobox(OnCallAGStatus.Firing, field)}
              />
            </td>
          </tr>

          <tr>
            <td>Acknowledged</td>

            <td>
              <Controller
                name={'additional_settings.state_mapping.acknowledged'}
                control={control}
                render={({ field }) => renderStatusCombobox(OnCallAGStatus.Acknowledged, field)}
              />
            </td>
          </tr>

          <tr>
            <td>Resolved</td>
            <td>
              <Controller
                name={'additional_settings.state_mapping.resolved'}
                control={control}
                render={({ field }) => renderStatusCombobox(OnCallAGStatus.Resolved, field)}
              />
            </td>
          </tr>

          <tr>
            <td>Silenced</td>
            <td>
              <Controller
                name={'additional_settings.state_mapping.silenced'}
                control={control}
                render={({ field }) => renderStatusCombobox(OnCallAGStatus.Silenced, field)}
              />
            </td>
          </tr>
        </tbody>
      </table>
    </Stack>
  );
});
