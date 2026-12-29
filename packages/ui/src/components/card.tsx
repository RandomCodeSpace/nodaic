import { useId, type ForwardedRef, type ReactElement, type ReactNode } from 'react';
import { cx } from './cx.ts';
import { withRef } from './with-ref.ts';
import type { NativeProps } from './native-props.ts';
import type { Tone } from './tone.ts';

type Head =
  | {
      title: ReactNode;
      /** A mark before the title, for example an icon. */
      mark?: ReactNode;
      /** The color of the mark. The card itself stays quiet. */
      tone?: Tone;
      /** A screen reader says the title with the buttons in the card, for example for a question. */
      group?: boolean;
      /** Things at the end of the title line, for example a `Tag`. A card without a title has no such line. */
      aside?: ReactNode;
    }
  | { title?: never; mark?: never; tone?: never; group?: never; aside?: never };

interface CardBase extends Omit<NativeProps<'div'>, 'title'> {
  /** `none` is for a list or a picture that goes to the edge of the card. */
  padding?: 'normal' | 'none';
}

export type CardProps = CardBase & Head;

/** A surface for one thing and what belongs to it. */
export const Card = withRef(function Card(
  { title, mark, tone, group = false, aside, padding = 'normal', className, children, ...rest }: CardProps,
  ref: ForwardedRef<HTMLDivElement>,
): ReactElement {
  const id = useId();
  const heading = (
    <h2 id={group ? id : undefined} className="nd-card-heading nd">
      {title}
    </h2>
  );
  return (
    <div
      {...(group ? { role: 'group', 'aria-labelledby': id } : undefined)}
      {...rest}
      ref={ref}
      className={cx('nd-card nd-flow', className)}
      data-padding={padding === 'none' ? 'none' : undefined}
    >
      {title ? (
        <div className="nd-card-head nd">
          {mark === undefined ? (
            heading
          ) : (
            <div className="nd-card-name nd" data-tone={tone}>
              {mark}
              {heading}
            </div>
          )}
          {aside}
        </div>
      ) : null}
      {children}
    </div>
  );
});
