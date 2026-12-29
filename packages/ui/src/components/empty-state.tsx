import { type ForwardedRef } from 'react';
import type { ReactElement, ReactNode } from 'react';
import type { Title } from './closed-types.ts';
import { cx } from './cx.ts';
import { withRef } from './with-ref.ts';
import type { NativeProps } from './native-props.ts';

export interface EmptyStateProps<Heading extends ReactNode = ReactNode> extends Omit<
  NativeProps<'div'>,
  'title'
> {
  /** What is not there, for example "No runs yet". */
  title: Title<Heading>;
  /** The button that makes the first one. */
  action?: ReactNode;
}

/** A place that has nothing to show. Say in the text how to get something. */
export const EmptyState = withRef(function EmptyState<Heading extends ReactNode>(
  { title, action, className, children, ...rest }: EmptyStateProps<Heading>,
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
