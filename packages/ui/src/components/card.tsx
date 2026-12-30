import { useId, type ForwardedRef, type ReactElement, type ReactNode } from 'react';
import { cx } from './cx.ts';
import { withRef } from './with-ref.ts';
import type { NativeProps } from './native-props.ts';
import type { Tone } from './tone.ts';

interface Titled {
  title: ReactNode;
  /** A mark before the title, for example an icon. */
  mark?: ReactNode;
  /**
   * The color of the mark. A card with `warning`, `attention` or `danger` also has an edge in this color, because it waits
   * for the person. All others stay quiet.
   */
  tone?: Tone;
  /** A screen reader says the title with the buttons in the card, for example for a question. */
  group?: boolean;
  /** Things at the end of the title line, for example a `Tag`. A card without a title has no such line. */
  aside?: ReactNode;
}

interface Untitled {
  title?: never;
  mark?: never;
  tone?: never;
  group?: never;
  aside?: never;
  href?: never;
  target?: never;
  onClick?: never;
}

/** The complete card is one press. Buttons in it still work alone. */
type Press =
  | {
      /** The title is a link, and the complete card opens it. */
      href: string;
      target?: NativeProps<'a'>['target'];
      onClick?: NativeProps<'a'>['onClick'];
    }
  | {
      href?: never;
      target?: never;
      /** The title is a button, and the complete card presses it. */
      onClick: NonNullable<NativeProps<'button'>['onClick']>;
    }
  | { href?: never; target?: never; onClick?: never };

interface CardBase extends Omit<NativeProps<'div'>, 'title' | 'onClick'> {
  /** `none` is for a list or a picture that goes to the edge of the card. */
  padding?: 'normal' | 'none';
}

export type CardProps = CardBase & ((Titled & Press) | Untitled);

/** A surface for one thing and what belongs to it. */
export const Card = withRef(function Card(
  {
    title,
    mark,
    tone,
    group = false,
    aside,
    href,
    target,
    onClick,
    padding = 'normal',
    className,
    children,
    ...rest
  }: CardProps,
  ref: ForwardedRef<HTMLDivElement>,
): ReactElement {
  const id = useId();
  const presses = Boolean(title) && (href !== undefined || onClick !== undefined);
  const heading = (
    <h2 id={group ? id : undefined} className="nd-card-heading nd">
      {presses ? (
        // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- the types of the card keep the two forms apart
        <Cover {...({ href, target, onClick } as Press)}>{title}</Cover>
      ) : (
        title
      )}
    </h2>
  );
  return (
    <div
      {...(group ? { role: 'group', 'aria-labelledby': id } : undefined)}
      {...rest}
      ref={ref}
      className={cx('nd-card nd-flow', className)}
      data-padding={padding === 'none' ? 'none' : undefined}
      data-press={presses ? '' : undefined}
      data-edge={tone && urgent.has(tone) ? tone : undefined}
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
          {presses && given(aside) ? <span className="nd-card-over nd">{aside}</span> : aside}
        </div>
      ) : null}
      {presses && given(children) ? <div className="nd-card-over nd-flow nd">{children}</div> : children}
    </div>
  );
});

const urgent: ReadonlySet<Tone> = new Set(['warning', 'attention', 'danger']);

const given = (part: ReactNode): boolean =>
  part !== undefined && part !== null && part !== false && part !== '';

/** A link or a button whose area is the complete card. A card as a button could not have a button in it. */
function Cover({ href, target, onClick, children }: Press & { children: ReactNode }): ReactElement {
  if (href === undefined)
    return (
      <button type="button" className="nd-card-cover nd" onClick={onClick}>
        {children}
      </button>
    );
  return (
    <a
      className="nd-card-cover nd"
      href={href}
      target={target}
      rel={target === '_blank' ? 'noopener noreferrer' : undefined}
      onClick={onClick}
    >
      {children}
    </a>
  );
}
