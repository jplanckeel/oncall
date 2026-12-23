import React from 'react';

interface LegacyNavHeadingProps {
  children: React.JSX.Element;
  show?: boolean;
}

export const LegacyNavHeading = function (props: LegacyNavHeadingProps): React.JSX.Element {
  const { show = false, children } = props;
  return show ? children : null;
};
