import { type ForwardedRef } from 'react';
import type { ReactElement, ReactNode } from 'react';
import { cx } from './cx.ts';
import { withRef } from './with-ref.ts';
import type { NativeProps } from './native-props.ts';

export interface EmptyStateProps extends Omit<NativeProps<'div'>, 'title'> {
  /** What is not there, for example "No runs yet". */
  title: ReactNode;
  /** The button that makes the first one. */
  action?: ReactNode;
}

/** A place that has nothing to show. Say in the text how to get something. */
export const EmptyState = withRef(function EmptyState(
  { title, action, className, children, ...rest }: EmptyStateProps,
  ref: ForwardedRef<HTMLDivElement>,
): ReactElement {
  return (
    <div {...rest} ref={ref} className={cx('nd-empty', className)}>
      <h2 className="nd-empty-title">{title}</h2>
      {children ? <div className="nd-empty-text">{children}</div> : null}
      {action}
    </div>
  );
});
