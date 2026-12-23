import { css } from '@emotion/css';
import { GrafanaTheme2 } from '@grafana/data';

export const getPolicyStyles = (theme: GrafanaTheme2) => {
  return {
    note: css`
      white-space: nowrap;
    `,

    noteIcon: css`
      padding-right: 6px;

      &--green {
        color: ${theme.colors.success.text};
      }

      &--orange {
        color: ${theme.colors.warning.text};
      }

      &--default {
        color: ${theme.colors.text.link};
      }
    `,

    tooltip: css`
      max-width: none !important;
    `,

    control: css`
      margin-right: 10px !important;
    `,

    handle: css`
      cursor: move;

      &--disabled {
        cursor: not-allowed;
        pointer-events: none;
      }
    `,
  };
};
