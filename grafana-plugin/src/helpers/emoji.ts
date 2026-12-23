import { isValidElement } from 'react';

import { toArray } from 'react-emoji-render';

/**
 * Plain-text equivalent of `<Emoji text={text} />`: replaces `:shortcode:` / ascii aliases with native unicode emojis.
 * Useful where only strings can be rendered (e.g. Combobox option labels).
 */
export const emojifyText = (text: string): string =>
  toArray(text || '')
    .map((node) => {
      if (isValidElement<{ children?: unknown }>(node)) {
        return String(node.props.children ?? '');
      }
      return typeof node === 'string' || typeof node === 'number' ? String(node) : '';
    })
    .join('');
