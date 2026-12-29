import { type ForwardedRef } from 'react';
import type { ReactElement, ReactNode } from 'react';
import type { Title } from './closed-types.ts';
import { cx } from './cx.ts';
import { oneOf } from './one-of.ts';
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
  /** The place of the title in the outline of the page. */
  level?: 2 | 3 | 4 | 5 | 6;
}

/** A place that has nothing to show. Say in the text how to get something. */
export const EmptyState = withRef(function EmptyState<Heading extends ReactNode>(
  { title, action, level = 2, className, children, ...rest }: EmptyStateProps<Heading>,
  ref: ForwardedRef<HTMLDivElement>,
): ReactElement {
  const Level = `h${oneOf(level, [2, 3, 4, 5, 6] as const, 2)}` as const;
  return (
    <div {...rest} ref={ref} className={cx('nd-empty', className)}>
      <Level className="nd-empty-title nd">{title}</Level>
      {children ? <div className="nd-empty-text nd">{children}</div> : null}
      {action}
    </div>
  );
});
