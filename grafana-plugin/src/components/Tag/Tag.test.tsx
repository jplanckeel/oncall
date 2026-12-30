import React from 'react';

import { render, screen } from '@testing-library/react';

import { Tag, TagColor } from './Tag';

describe('Tag', () => {
  // e.g. the "Layer N" and "Override" tags of the schedule page
  it('renders without a color', () => {
    render(<Tag>Layer 1</Tag>);
    expect(screen.getByText('Layer 1')).toBeInTheDocument();
  });

  it.each([TagColor.SUCCESS_LABEL, '#3D71D9'])('renders with color %s', (color) => {
    render(<Tag color={color}>Layer 1</Tag>);
    expect(screen.getByText('Layer 1')).toBeInTheDocument();
  });
});
