import React, { ReactNode, useRef } from 'react';

import { CSSTransition } from 'react-transition-group';
import { CSSTransitionProps } from 'react-transition-group/CSSTransition';

type Props = Omit<CSSTransitionProps<HTMLDivElement>, 'nodeRef' | 'children'> & {
  children: ReactNode;
  className?: string;
};

/**
 * CSSTransition that passes its own `nodeRef`: without it, react-transition-group falls back to
 * ReactDOM.findDOMNode, which was removed in React 19 (used by Grafana >= 13.2).
 * The animation classes are applied to a wrapping div. Works as a direct child of TransitionGroup, which injects
 * the `in`/`onExited` props.
 */
export const CSSTransitionWithRef = ({ children, className, ...props }: Props) => {
  const nodeRef = useRef<HTMLDivElement>(null);

  return (
    // props is a union (timeout or addEndListener) that Omit<> flattens
    <CSSTransition {...(props as CSSTransitionProps<HTMLDivElement>)} nodeRef={nodeRef}>
      <div ref={nodeRef} className={className}>
        {children}
      </div>
    </CSSTransition>
  );
};
