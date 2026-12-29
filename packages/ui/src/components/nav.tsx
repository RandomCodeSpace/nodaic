'use client';

import { useId, type ForwardedRef, type ReactElement, type ReactNode } from 'react';
import { cx } from './cx.ts';
import { withRef } from './with-ref.ts';
import type { NativeProps } from './native-props.ts';

export interface NavProps extends NativeProps<'nav'> {
  'aria-label': string;
}

/** Links to the main pages, in the bar. Set `aria-current="page"` on the link of this page. */
export const NavTabs = withRef(function NavTabs(
  { className, ...rest }: NavProps,
  ref: ForwardedRef<HTMLElement>,
): ReactElement {
  return <nav {...rest} ref={ref} className={cx('nd-nav-tabs', className)} />;
});

export interface NavListProps extends NativeProps<'nav'> {
  /** The title above the list. It is also the name of the list. */
  title: string;
}

/** A list of links in the rail. */
export const NavList = withRef(function NavList(
  { title, className, children, ...rest }: NavListProps,
  ref: ForwardedRef<HTMLElement>,
): ReactElement {
  const id = useId();
  return (
    <nav {...rest} ref={ref} aria-labelledby={id} className={cx('nd-nav-list', className)}>
      <h2 id={id} className="nd-rail-title">
        {title}
      </h2>
      <ul className="nd-part">{children}</ul>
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
    <li className="nd-part">
      <a
        {...rest}
        ref={ref}
        aria-current={current ? 'page' : undefined}
        className={cx('nd-nav-item', className)}
      >
        {mark}
        <span className="nd-nav-text">{children}</span>
        {detail === undefined ? null : <span className="nd-nav-detail">{detail}</span>}
      </a>
    </li>
  );
});
