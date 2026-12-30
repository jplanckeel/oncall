import React from 'react';

import { dateTime } from '@grafana/data';
import { render, screen } from '@testing-library/react';

import { TimeOfDayInput } from './TimeOfDayInput';

describe('TimeOfDayInput', () => {
  it('shows the new time when the value changes from the outside', () => {
    const { rerender } = render(<TimeOfDayInput value={dateTime('2024-01-01T02:00:00')} onChange={jest.fn()} />);
    expect(screen.getByRole('combobox')).toHaveValue('02:00');

    rerender(<TimeOfDayInput value={dateTime('2024-01-01T23:00:00')} onChange={jest.fn()} />);
    expect(screen.getByRole('combobox')).toHaveValue('23:00');
  });

  it('is not remounted when the time stays the same', () => {
    const { rerender } = render(<TimeOfDayInput value={dateTime('2024-01-01T02:00:00')} onChange={jest.fn()} />);
    const input = screen.getByRole('combobox');

    rerender(<TimeOfDayInput value={dateTime('2024-01-02T02:00:00')} onChange={jest.fn()} />);
    expect(screen.getByRole('combobox')).toBe(input);
  });
});
