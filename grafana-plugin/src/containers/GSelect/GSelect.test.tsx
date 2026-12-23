import React from 'react';

import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { GSelect } from './GSelect';

interface Team {
  id: string;
  name: string;
}

const items: Record<string, Team> = {
  t1: { id: 't1', name: 'Team One' },
  t2: { id: 't2', name: 'Team Two' },
};

const getProps = (overrides = {}) => ({
  items,
  fetchItemsFn: jest.fn().mockResolvedValue(undefined),
  fetchItemFn: jest.fn().mockResolvedValue(undefined),
  getSearchResult: () => Object.values(items),
  displayField: 'name',
  valueField: 'id',
  placeholder: 'Select team',
  onChange: jest.fn(),
  ...overrides,
});

describe('GSelect', () => {
  beforeAll(() => {
    // Combobox virtualizes its options list and measures the menu
    Object.defineProperty(HTMLElement.prototype, 'offsetHeight', { configurable: true, value: 500 });
    Object.defineProperty(HTMLElement.prototype, 'offsetWidth', { configurable: true, value: 500 });
    jest.spyOn(Element.prototype, 'getBoundingClientRect').mockReturnValue({
      width: 500,
      height: 500,
      top: 0,
      left: 0,
      right: 500,
      bottom: 500,
      x: 0,
      y: 0,
      toJSON: () => ({}),
    });
    // MultiCombobox measures its pills
    window.IntersectionObserver = jest.fn().mockImplementation(() => ({
      observe: jest.fn(),
      unobserve: jest.fn(),
      disconnect: jest.fn(),
    }));
  });

  it('displays the label of the selected item', () => {
    render(<GSelect<Team> {...getProps({ value: 't2' })} />);

    expect(screen.getByRole('combobox')).toHaveValue('Team Two');
  });

  it('fetches the selected item when it is not loaded yet', () => {
    const props = getProps({ value: 'unknown' });
    render(<GSelect<Team> {...props} />);

    expect(props.fetchItemFn).toHaveBeenCalledWith('unknown');
  });

  it('loads options asynchronously and calls onChange with the id and the item', async () => {
    const props = getProps();
    render(<GSelect<Team> {...props} />);

    await userEvent.click(screen.getByRole('combobox'));
    await waitFor(() => expect(props.fetchItemsFn).toHaveBeenCalledWith(''));
    await userEvent.click(await screen.findByText('Team One'));

    await waitFor(() => expect(props.onChange).toHaveBeenCalledWith('t1', items.t1));
  });

  it('calls onChange with ids and items in multi mode', async () => {
    const props = getProps({ isMulti: true, value: ['t1'] });
    render(<GSelect<Team> {...props} />);

    expect(screen.getByText('Team One')).toBeInTheDocument();

    await userEvent.click(screen.getByRole('combobox'));
    await userEvent.click(await screen.findByText('Team Two'));

    await waitFor(() => expect(props.onChange).toHaveBeenCalledWith(['t1', 't2'], [items.t1, items.t2]));
  });
});
