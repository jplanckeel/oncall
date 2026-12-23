import { css } from '@emotion/css';
import { GrafanaTheme2 } from '@grafana/data';

export const getBlockStyles = (theme: GrafanaTheme2) => {
  return {
    root: css`
      padding: 16px;
      border-radius: ${theme.shape.radius.default};

      &--withBackGround {
        background: ${theme.colors.background.secondary};
      }

      &--fullWidth {
        width: 100%;
      }

      &--hover:hover {
        background: ${theme.isLight ? theme.colors.background.canvas : theme.colors.action.selected};
      }

      &--bordered {
        border: 1px solid ${theme.colors.border.weak};
      }

      &--shadowed {
        box-shadow: ${theme.shadows.z3};
      }
    `,
  };
};
