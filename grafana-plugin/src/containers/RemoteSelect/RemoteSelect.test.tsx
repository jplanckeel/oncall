import React from 'react';

import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Provider } from 'mobx-react';

import { makeRequest } from 'network/network';

import { RemoteSelect } from './RemoteSelect';

jest.mock('network/network', () => ({
  makeRequest: jest.fn(),
  isNetworkError: jest.fn(),
}));

const options = [
  { value: false, display_name: 'Off' },
  { value: true, display_name: 'On' },
  { value: null, display_name: 'Inherit' },
];

const renderSelect = (props: Partial<React.ComponentProps<typeof RemoteSelect>>) =>
  render(
    <Provider store={{}}>
      <RemoteSelect href="/options/" value={null} onChange={jest.fn()} {...props} />
    </Provider>
  );

describe('RemoteSelect', () => {
  beforeAll(() => {
    Object.defineProperty(HTMLElement.prototype, 'offsetHeight', { configurable: true, value: 500 });
    Object.defineProperty(HTMLElement.prototype, 'offsetWidth', { configurable: true, value: 500 });
    window.IntersectionObserver = jest.fn().mockImplementation(() => ({
      observe: jest.fn(),
      unobserve: jest.fn(),
      disconnect: jest.fn(),
    }));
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
  });

  beforeEach(() => {
    (makeRequest as jest.Mock).mockResolvedValue(options);
  });

  it('preloads the options to display the label of a non string value', async () => {
    renderSelect({ value: true });

    await waitFor(() => expect(screen.getByRole('combobox')).toHaveValue('On'));
    expect(makeRequest).toHaveBeenCalledWith('/options/', { params: { search: '' } });
  });

  it('calls onChange with the raw (non string) value and the item', async () => {
    const onChange = jest.fn();
    renderSelect({ value: true, onChange });
    await waitFor(() => expect(screen.getByRole('combobox')).toHaveValue('On'));

    await userEvent.click(screen.getByRole('combobox'));
    await userEvent.click(await screen.findByText('Inherit'));

    await waitFor(() => expect(onChange).toHaveBeenCalledWith(null, options[2]));
  });
});
