import React, { FC } from 'react';

import { css } from '@emotion/css';
import { Button as GrafanaButton, ButtonProps as GrafanaButtonProps, useStyles2 } from '@grafana/ui';
import cn from 'classnames';

// GrafanaButtonProps is a union (a button without children needs an aria-label or a tooltip), so it can't be
// extended by an interface
type ButtonProps = GrafanaButtonProps & {
  showAsLink?: boolean;
};

export const Button: FC<ButtonProps> = ({ showAsLink, className, fill, ...props }) => {
  const styles = useStyles2(getStyles);

  return (
    <GrafanaButton
      {...(props as GrafanaButtonProps)}
      className={cn({ [styles.asLink]: showAsLink }, className)}
      fill={showAsLink ? 'text' : fill}
    />
  );
};

const getStyles = () => ({
  asLink: css`
    &,
    &:hover {
      background: none;
      display: inline;
      height: unset;
      padding: 0;
      border: none;
    }
  `,
});
