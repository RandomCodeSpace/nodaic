import { cx, withRef } from '@nodaic/ui/internal';
import type { ForwardedRef, ReactElement, ReactNode } from 'react';
import type { NativeProps } from '@nodaic/ui';

export interface WelcomeProps extends Omit<NativeProps<'div'>, 'title'> {
  title: ReactNode;
  /** The level of the title in the page. */
  level?: 1 | 2 | 3;
  description?: ReactNode;
  /** A picture above the title. Without it, the path of the look shows. */
  mark?: ReactNode;
}

/** What a conversation shows before its first message. Put `Prompts` in it. */
export const Welcome = withRef(function Welcome(
  { title, level = 2, description, mark, className, children, ...rest }: WelcomeProps,
  ref: ForwardedRef<HTMLDivElement>,
): ReactElement {
  // Only these levels have a design.
  const Title = `h${[1, 2, 3].includes(level) ? level : 2}` as const;
  return (
    <div {...rest} ref={ref} className={cx('nd-welcome nd-chat', className)}>
      {mark ?? <span className="nd-chat-path nd" aria-hidden="true" />}
      <Title className="nd-welcome-title nd">{title}</Title>
      {description ? <p className="nd-welcome-text nd">{description}</p> : null}
      {children}
    </div>
  );
});
