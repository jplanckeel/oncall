import React, { FC, useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { css } from '@emotion/css';
import { Combobox, ComboboxOption } from '@grafana/ui';
import dayjs from 'dayjs';
import { sortBy } from 'lodash-es';
import { observer } from 'mobx-react';

import { allTimezones, getGMTTimezoneLabelBasedOnOffset, getTzOffsetString } from 'models/timezone/timezone.helpers';
import { UserHelper } from 'models/user/user.helpers';
import { useStore } from 'state/useStore';

interface TimezoneOption {
  value: number; // utcOffset
  label: string;
  description: string;
  timezone?: string;
}

// Combobox values: the utcOffset as a string, or this prefix + a timezone name for the "Select <timezone>" option
const CREATE_OPTION_PREFIX = 'create:';

const toComboboxOption = ({ value, label, description }: TimezoneOption): ComboboxOption<string> => ({
  value: String(value),
  label,
  description: description || undefined,
});

interface UserTimezoneSelectProps {
  scheduleId?: string;
  onChange: (value: number) => void;
}

export const UserTimezoneSelect: FC<UserTimezoneSelectProps> = observer(({ scheduleId, onChange }) => {
  const store = useStore();
  const users = UserHelper.getSearchResult(store.userStore).results || [];

  const [extraOptions, setExtraOptions] = useState<TimezoneOption[]>([
    {
      value: 0,
      label: 'GMT',
      description: '',
    },
  ]);

  const options = useMemo(() => {
    return sortBy(
      users.reduce(
        (memo, user) => {
          const moment = dayjs().tz(user.timezone);
          const utcOffset = moment.utcOffset();

          let item = memo.find((item) => item.value === utcOffset);

          if (!item) {
            item = {
              value: utcOffset,
              label: getGMTTimezoneLabelBasedOnOffset(utcOffset),
              description: user.username,
            };

            memo.push(item);
          } else {
            item.description += item.description ? ', ' + user.username : user.username;
          }

          return memo;
        },
        [...extraOptions.map((option) => ({ ...option }))]
      ),
      ({ value }) => value
    );
  }, [users, extraOptions]);

  const selectedOption = options.find(({ value }) => value === store.timezoneStore.selectedTimezoneOffset);

  // memoized on content: a new object on each render would make Combobox reset the typed search
  const selectedValue = useMemo(
    () => (selectedOption ? toComboboxOption(selectedOption) : null),
    [selectedOption?.value, selectedOption?.label, selectedOption?.description]
  );

  const optionsRef = useRef(options);
  optionsRef.current = options;

  // Async options so that the search also matches users (description) and timezone names, and so that a matching
  // timezone can be picked even when no user is in it (replaces the former allowCustomValue / onCreateOption)
  const loadOptions = useCallback(async (search: string): Promise<Array<ComboboxOption<string>>> => {
    const query = search.toLowerCase();

    const result = optionsRef.current
      .filter((option) =>
        [option.label, option.description, option.timezone].some((field) => field?.toLowerCase().includes(query))
      )
      .map(toComboboxOption);

    if (query) {
      const matched = allTimezones.find((tz) => tz.toLowerCase().includes(query));
      if (matched) {
        result.push({
          value: `${CREATE_OPTION_PREFIX}${matched}`,
          label: `Select ${getTzOffsetString(dayjs().tz(matched))} (${matched})`,
        });
      }
    }

    return result;
  }, []);

  useEffect(() => {
    if (selectedOption?.value) {
      store.timezoneStore.setSelectedTimezoneOffset(selectedOption.value);
    }
  }, [options]);

  const handleCreateOption = useCallback(
    (matched: string) => {
      if (matched) {
        const now = dayjs().tz(matched);
        const utcOffset = now.utcOffset();
        store.timezoneStore.setSelectedTimezoneOffset(utcOffset);
        store.scheduleStore.refreshEvents(scheduleId);

        if (options.some((option) => option.value === utcOffset)) {
          return;
        }

        setExtraOptions((extraOptions) => [
          ...extraOptions,
          {
            value: utcOffset,
            timezone: matched,
            label: getTzOffsetString(now),
            description: '',
          },
        ]);
      }
    },
    [options]
  );

  return (
    <div
      className={css`
        width: auto;
      `}
      data-testid="timezone-select"
    >
      <Combobox<string>
        value={selectedValue}
        onChange={({ value }) => {
          if (value.startsWith(CREATE_OPTION_PREFIX)) {
            handleCreateOption(value.slice(CREATE_OPTION_PREFIX.length));
            return;
          }

          const utcOffset = Number(value);
          store.timezoneStore.setSelectedTimezoneOffset(utcOffset);

          onChange(utcOffset);
        }}
        width={30}
        options={loadOptions}
        noOptionsMessage="Not found"
      />
    </div>
  );
});
