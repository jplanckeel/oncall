import React from 'react';

import { css, cx } from '@emotion/css';
import { GrafanaTheme2, SelectableValue } from '@grafana/data';
import { Button, Combobox, ComboboxOption, IconButton, withTheme2 } from '@grafana/ui';
import { UserAction } from 'helpers/authorization/authorization';
import { openWarningNotification } from 'helpers/helpers';
import { isNumber } from 'lodash';

import { PluginLink } from 'components/PluginLink/PluginLink';
import { SortableItem } from 'components/SortableList/SortableList';
import { Timeline } from 'components/Timeline/Timeline';
import { WithPermissionControlTooltip } from 'containers/WithPermissionControl/WithPermissionControlTooltip';
import { NotificationPolicyType, prepareNotificationPolicy } from 'models/notification_policy/notification_policy';
import { Organization } from 'models/organization/organization.types';
import { ApiSchemas } from 'network/oncall-api/api.types';
import { AppFeature } from 'state/features';
import { RootStore } from 'state/rootStore';
import { SelectOption } from 'state/types';


import { DragHandle } from './DragHandle';
import { POLICY_DURATION_LIST_MINUTES } from './Policy.consts';
import { PolicyNote } from './PolicyNote';

// Combobox options for the wait delay presets (in minutes). Typed values may also be custom strings (createCustomValue).
const WAIT_DELAY_OPTIONS_MINUTES: Array<ComboboxOption<number | string>> = POLICY_DURATION_LIST_MINUTES.map(
  ({ value, label }) => ({ value: Number(value), label: String(label) })
);

export interface NotificationPolicyProps {
  theme: GrafanaTheme2;
  data: NotificationPolicyType;
  slackTeamIdentity?: Organization['slack_team_identity'];
  slackUserIdentity?: ApiSchemas['User']['slack_user_identity'];
  onChange: (id: NotificationPolicyType['id'], value: NotificationPolicyType) => void;
  onDelete: (id: string) => void;
  notificationChoices: any[];
  channels?: any[];
  waitDelays?: SelectOption[];
  notifyByOptions?: SelectOption[];
  telegramVerified: boolean;
  phoneStatus: number;
  isMobileAppConnected: boolean;
  showCloudConnectionWarning: boolean;
  color: string;
  number: number;
  userAction: UserAction;
  store: RootStore;
  isDisabled?: boolean;
}

export class _NotificationPolicy extends React.Component<NotificationPolicyProps, any> {
  constructor(props: NotificationPolicyProps) {
    super(props);
  }

  render() {
    const { data, notificationChoices, number, color, userAction, isDisabled, theme } = this.props;
    const { id, step } = data;
    const styles = getStyles(theme);

    return (
      <Timeline.Item className={cx(styles.root)} number={number} backgroundHexNumber={color}>
        <div className={cx(styles.step)}>
          {!isDisabled && (
            <WithPermissionControlTooltip userAction={userAction}>
              <DragHandle />
            </WithPermissionControlTooltip>
          )}
          <div className={styles.control}>
            <WithPermissionControlTooltip userAction={userAction}>
              <Combobox<number | string>
                width={25}
                onChange={this._getOnChangeHandler('step')}
                value={step}
                options={notificationChoices.map((option: SelectOption) => ({
                  label: option.display_name,
                  value: option.value,
                }))}
                disabled={isDisabled}
              />
            </WithPermissionControlTooltip>
          </div>
          {this._renderControls(isDisabled)}
          <WithPermissionControlTooltip userAction={userAction}>
            <IconButton
              aria-label="Remove"
              className={cx(styles.control)}
              name="trash-alt"
              onClick={this._getDeleteClickHandler(id)}
              variant="secondary"
              disabled={isDisabled}
            />
          </WithPermissionControlTooltip>
          {this._renderNote()}
        </div>
      </Timeline.Item>
    );
  }

  _renderControls(disabled: boolean) {
    const { data } = this.props;
    const { step } = data;

    switch (step) {
      case 0:
        return <>{this._renderWaitDelays(disabled)}</>;

      case 1:
        return <>{this._renderNotifyBy(disabled)}</>;

      default:
        return null;
    }
  }

  _renderSlackNote() {
    const { slackTeamIdentity, slackUserIdentity } = this.props;

    if (!slackTeamIdentity) {
      return (
        <PolicyNote type="danger">
          Slack Integration required{' '}
          <PluginLink query={{ page: 'chat-ops' }}>
            <Button size="sm" fill="text">
              Install
            </Button>
          </PluginLink>
        </PolicyNote>
      );
    }

    if (!slackUserIdentity) {
      return <PolicyNote type="danger">Slack account is not connected</PolicyNote>;
    }

    return null;
  }

  _renderPhoneNote() {
    const { phoneStatus } = this.props;

    switch (phoneStatus) {
      case 0:
        return <PolicyNote type="danger">Cloud is not synced</PolicyNote>;
      case 1:
        return <PolicyNote type="danger">User is not matched with cloud</PolicyNote>;
      case 2:
        return <PolicyNote type="danger">Phone number is not verified</PolicyNote>;
      case 3:
        return <PolicyNote type="success">Phone number is verified</PolicyNote>;

      default:
        return null;
    }
  }

  _renderMobileAppNote() {
    const { isMobileAppConnected, showCloudConnectionWarning } = this.props;

    if (showCloudConnectionWarning) {
      return <PolicyNote type="danger">Cloud is not connected</PolicyNote>;
    }

    if (!isMobileAppConnected) {
      return <PolicyNote type="danger">Mobile app is not connected</PolicyNote>;
    }

    return <PolicyNote type="success">Mobile app is connected</PolicyNote>;
  }

  _renderTelegramNote() {
    const { telegramVerified, store } = this.props;

    if (!store.hasFeature(AppFeature.Telegram)) {
      return null;
    }

    return telegramVerified ? (
      <PolicyNote type="success">Telegram is connected</PolicyNote>
    ) : (
      <PolicyNote type="danger">Telegram is not connected</PolicyNote>
    );
  }

  private _renderWaitDelays(disabled: boolean) {
    const { data, userAction, theme } = this.props;
    const { wait_delay } = data;

    const styles = getStyles(theme);

    const waitDelayInSeconds = parseFloat(wait_delay);
    const waitDelayInMinutes = waitDelayInSeconds / 60;

    return (
      <WithPermissionControlTooltip userAction={userAction}>
        <div className={styles.container}>
          <div className={styles.control}>
            <Combobox<number | string>
              key="wait-delay"
              width={12}
              // a value missing from the presets is displayed as-is by Combobox
              value={wait_delay ? waitDelayInMinutes : null}
              disabled={disabled}
              onChange={(option) => {
                if (typeof option.value === 'string') {
                  // custom typed value
                  this._onCreateWaitDelay(option.value);
                } else {
                  this._getOnChangeHandler('wait_delay')({ value: option.value * 60 });
                }
              }}
              options={WAIT_DELAY_OPTIONS_MINUTES}
              createCustomValue
            />
          </div>
          minute(s)
        </div>
      </WithPermissionControlTooltip>
    );
  }

  private _onCreateWaitDelay(option: string) {
    if (!isNumber(+option)) {
      return;
    }

    const num = parseFloat(option);

    if (!Number.isInteger(+option)) {
      return openWarningNotification('Given number must be an integer');
    }

    if (num < 1 || num > 24 * 60) {
      return openWarningNotification('Given number must be in the range of 1 minute and 24 hours');
    }

    this._getOnChangeHandler('wait_delay')({ value: num * 60 });
  }

  private _renderNotifyBy(disabled: boolean) {
    const { data, notifyByOptions = [], theme, userAction } = this.props;
    const { notify_by } = data;

    const styles = getStyles(theme);

    return (
      <div className={styles.control}>
        <WithPermissionControlTooltip userAction={userAction}>
          <Combobox<number | string>
            key="notify_by"
            placeholder="Notify by"
            width={25}
            value={notify_by}
            disabled={disabled}
            onChange={this._getOnChangeHandler('notify_by')}
            options={notifyByOptions.map((notifyByOption: SelectOption) => ({
              label: notifyByOption.display_name,
              value: notifyByOption.value,
            }))}
          />
        </WithPermissionControlTooltip>
      </div>
    );
  }

  _renderNote() {
    const { data } = this.props;
    const { notify_by } = data;

    switch (notify_by) {
      case 0:
        return <>{this._renderSlackNote()}</>;

      case 1:
        return <>{this._renderPhoneNote()}</>;

      case 2:
        return <>{this._renderPhoneNote()}</>;

      case 3:
        return <>{this._renderTelegramNote()}</>;

      case 5:
        return <>{this._renderMobileAppNote()}</>;

      case 6:
        return <>{this._renderMobileAppNote()}</>;

      default:
        return null;
    }
  }

  _getOnChangeHandler = (field: string) => {
    return ({ value }: SelectableValue) => {
      const { data, onChange = () => {} } = this.props;
      const { id } = data;

      const newData: NotificationPolicyType = {
        ...prepareNotificationPolicy(data),
        [field]: value,
      };

      onChange(id, newData);
    };
  };

  _getDeleteClickHandler = (id: string) => {
    const { onDelete } = this.props;

    return () => {
      onDelete(id);
    };
  };
}

const getStyles = (_theme: GrafanaTheme2) => {
  return {
    root: css`
      z-index: 1062;
    `,

    step: css`
      display: flex;
      align-items: center;
    `,

    control: css`
      margin-right: 10px;
      flex-shrink: 0;
    `,

    container: css`
      width: 200px;
      display: flex;
      align-items: center;
      margin-right: 12px;
    `,
  };
};

const ThemedNotificationPolicy = withTheme2(_NotificationPolicy);

/** Notification step, sortable inside a SortableList */
export const NotificationPolicy = (props: Omit<NotificationPolicyProps, 'theme'>) => (
  <SortableItem id={props.data.id} disabled={props.isDisabled}>
    <ThemedNotificationPolicy {...props} />
  </SortableItem>
);
