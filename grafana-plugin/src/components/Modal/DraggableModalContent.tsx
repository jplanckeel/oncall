import React, { HTMLAttributes, ReactNode, Ref, useCallback, useRef } from 'react';

import Draggable, { DraggableProps } from 'react-draggable';

type ContentProps = HTMLAttributes<HTMLDivElement> & { ref?: Ref<HTMLDivElement> };

interface DraggableModalContentProps extends Partial<Omit<DraggableProps, 'nodeRef' | 'children'>> {
  // props react-modal hands to `contentElement`, including its own content ref
  contentProps: ContentProps;
  children: ReactNode;
}

/**
 * Draggable wrapper for react-modal's `contentElement`.
 *
 * Passes `nodeRef` to react-draggable so it never falls back to `ReactDOM.findDOMNode`,
 * which no longer exists in React 19 (Grafana >= 13.2), while keeping react-modal's own ref.
 */
export const DraggableModalContent = ({ contentProps, children, ...draggableProps }: DraggableModalContentProps) => {
  const nodeRef = useRef<HTMLDivElement>(null);
  const { ref: contentRef, ...rest } = contentProps;

  const setRef = useCallback(
    (element: HTMLDivElement | null) => {
      nodeRef.current = element;
      if (typeof contentRef === 'function') {
        contentRef(element);
      } else if (contentRef) {
        (contentRef as React.MutableRefObject<HTMLDivElement | null>).current = element;
      }
    },
    [contentRef]
  );

  return (
    <Draggable nodeRef={nodeRef as React.RefObject<HTMLElement>} {...draggableProps}>
      <div {...rest} ref={setRef}>
        {children}
      </div>
    </Draggable>
  );
};
