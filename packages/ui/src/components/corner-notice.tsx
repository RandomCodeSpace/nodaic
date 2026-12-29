import type { ForwardedRef, ReactElement, ReactNode } from 'react';
import type { Name } from './closed-types.ts';
import { cx } from './cx.ts';
import type { NativeProps } from './native-props.ts';
import { withRef } from './with-ref.ts';

export interface CornerNoticeProps<Heading extends string = string> extends Omit<
  NativeProps<'section'>,
  'title'
> {
  title: Name<Heading>;
  /** One or two buttons with the answers. */
  actions: ReactNode;
}

/**
 * A question in a corner of the window that waits for an answer, for example "Allow messages?". It does not take the
 * focus. Draw it only while it waits. For news that go away by themselves, use `toast`.
 */
export const CornerNotice = withRef(function CornerNotice<Heading extends string>(
  { title, actions, className, children, ...rest }: CornerNoticeProps<Heading>,
  ref: ForwardedRef<HTMLElement>,
): ReactElement {
  return (
    <section
      // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- an `output` cannot have buttons and a title
      role="status"
      aria-label={title}
      {...rest}
      ref={ref}
      className={cx('nd-corner-notice', className)}
    >
      <strong className="nd-corner-notice-title nd">{title}</strong>
      {children ? <div className="nd-corner-notice-text nd">{children}</div> : null}
      <div className="nd-corner-notice-actions nd">{actions}</div>
    </section>
  );
});
