'use client';

import { useId, type ForwardedRef, type ReactElement, type ReactNode } from 'react';
import type { Name } from './closed-types.ts';
import { cx } from './cx.ts';
import { given } from './given.ts';
import { InfoMark } from './info-tip.tsx';
import { oneOf } from './one-of.ts';
import { withRef } from './with-ref.ts';
import type { NativeProps } from './native-props.ts';

export interface GroupProps<Heading extends string = string> extends NativeProps<'div'> {
  title: Name<Heading>;
  /** An icon before the title. */
  mark?: ReactNode;
  /** What the title means, in the tip of a small "i" after it. */
  info?: ReactNode;
  /** A quiet text after the title. */
  detail?: ReactNode;
  /** Things at the end of the title line, for example a `Tag`. In a part of a `PanePage`, words can have a second line. */
  aside?: ReactNode;
  /** `large` is the title of a panel. `pane` is a part of a `PanePage`: it has a line above it and the space of the page at its sides. */
  size?: 'medium' | 'pane' | 'large';
  /** The place of the title in the outline of the page. */
  level?: 2 | 3 | 4 | 5 | 6;
}

/** A titled part of the rail or of the panel. */
export const Group = withRef(function Group<Heading extends string>(
  {
    title,
    mark,
    info,
    detail,
    aside,
    size = 'medium',
    level = 2,
    className,
    children,
    ...rest
  }: GroupProps<Heading>,
  ref: ForwardedRef<HTMLDivElement>,
): ReactElement {
  const id = useId();
  const Level = `h${oneOf(level, [2, 3, 4, 5, 6] as const, 2)}` as const;
  return (
    <div
      // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- a fieldset is for form controls, and a section is a landmark
      role="group"
      {...rest}
      ref={ref}
      aria-labelledby={id}
      className={cx('nd-group', className)}
      data-size={size}
    >
      <div className="nd-group-head nd">
        <div className="nd-group-name nd">
          {mark}
          <Level
            id={id}
            className={
              size === 'large'
                ? 'nd-group-title nd'
                : size === 'pane'
                  ? 'nd-group-part nd'
                  : 'nd-rail-title nd'
            }
          >
            {title}
          </Level>
          {given(info) ? <InfoMark nameId={id}>{info}</InfoMark> : null}
          {detail === undefined ? null : <span className="nd-group-detail nd">{detail}</span>}
        </div>
        {given(aside) ? <div className="nd-group-aside nd">{aside}</div> : null}
      </div>
      {children}
    </div>
  );
});

/** Buttons in one line. In a panel, they stay at the bottom. */
export const Actions = withRef(function Actions(
  { className, ...rest }: NativeProps<'div'>,
  ref: ForwardedRef<HTMLDivElement>,
): ReactElement {
  return <div {...rest} ref={ref} className={cx('nd-actions', className)} />;
});
