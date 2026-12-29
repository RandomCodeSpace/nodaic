'use client';

import { useId, type ForwardedRef, type ReactElement, type ReactNode } from 'react';
import type { Name } from './closed-types.ts';
import { cx } from './cx.ts';
import { withRef } from './with-ref.ts';
import type { NativeProps } from './native-props.ts';

export interface NavProps<Label extends string = string> extends Omit<NativeProps<'nav'>, 'aria-label'> {
  'aria-label': Name<Label>;
}

/** Links to the main pages, in the bar. Set `aria-current="page"` on the link of this page. */
export const NavTabs = withRef(function NavTabs<Label extends string>(
  { className, ...rest }: NavProps<Label>,
  ref: ForwardedRef<HTMLElement>,
): ReactElement {
  return <nav {...rest} ref={ref} className={cx('nd-nav-tabs', className)} />;
});

export interface NavListProps<Heading extends string = string> extends NativeProps<'nav'> {
  /** The title above the list. It is also the name of the list. */
  title: Name<Heading>;
}

/** A list of links in the rail. */
export const NavList = withRef(function NavList<Heading extends string>(
  { title, className, children, ...rest }: NavListProps<Heading>,
  ref: ForwardedRef<HTMLElement>,
): ReactElement {
  const id = useId();
  return (
    <nav {...rest} ref={ref} aria-labelledby={id} className={cx('nd-nav-list', className)}>
      <h2 id={id} className="nd-rail-title nd">
        {title}
      </h2>
      <ul className="nd-part nd">{children}</ul>
    </nav>
  );
});

export interface NavItemProps extends NativeProps<'a'> {
  href: string;
  /** The page that the user looks at. */
  current?: boolean;
  /** A mark before the text, for example a `Dot`. */
  mark?: ReactNode;
  detail?: ReactNode;
}

export const NavItem = withRef(function NavItem(
  { current = false, mark, detail, className, children, ...rest }: NavItemProps,
  ref: ForwardedRef<HTMLAnchorElement>,
): ReactElement {
  return (
    <li className="nd-part nd">
      <a
        {...rest}
        ref={ref}
        aria-current={current ? 'page' : undefined}
        className={cx('nd-nav-item', className)}
      >
        {mark}
        <span className="nd-nav-text nd">{children}</span>
        {detail === undefined ? null : <span className="nd-nav-detail nd">{detail}</span>}
      </a>
    </li>
  );
});
