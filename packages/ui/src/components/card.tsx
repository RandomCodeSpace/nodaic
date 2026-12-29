import { type ForwardedRef } from 'react';
import type { ReactElement, ReactNode } from 'react';
import { cx } from './cx.ts';
import { withRef } from './with-ref.ts';
import type { NativeProps } from './native-props.ts';

type Head =
  | {
      title: ReactNode;
      /** Things at the end of the title line, for example a `Tag`. A card without a title has no such line. */
      aside?: ReactNode;
    }
  | { title?: never; aside?: never };

interface CardBase extends Omit<NativeProps<'div'>, 'title'> {
  /** `none` is for a list or a picture that goes to the edge of the card. */
  padding?: 'normal' | 'none';
}

export type CardProps = CardBase & Head;

/** A surface for one thing and what belongs to it. */
export const Card = withRef(function Card(
  { title, aside, padding = 'normal', className, children, ...rest }: CardProps,
  ref: ForwardedRef<HTMLDivElement>,
): ReactElement {
  return (
    <div
      {...rest}
      ref={ref}
      className={cx('nd-card nd-flow', className)}
      data-padding={padding === 'none' ? 'none' : undefined}
    >
      {title ? (
        <div className="nd-card-head">
          <h2 className="nd-card-heading">{title}</h2>
          {aside}
        </div>
      ) : null}
      {children}
    </div>
  );
});
