'use client';

import { createContext, use, useId, type ComponentProps, type ReactElement, type ReactNode } from 'react';
import { IconButton } from './button.tsx';
import { cx } from './cx.ts';
import { MenuIcon } from './icons.tsx';
import { useLook } from './theme.tsx';

const RailContext = createContext<string | null>(null);

export interface ShellProps extends ComponentProps<'div'> {
  /** The line at the top. Use `Bar`. */
  bar?: ReactNode;
  /** What is at the start of the page: the navigation. It is a drawer on a narrow screen. */
  rail?: ReactNode;
  railLabel?: string;
  /** What is at the end of the page: the details. It goes below the content on a narrow screen. */
  panel?: ReactNode;
  panelLabel?: string;
}

/** The frame of an application. It fills the window, and each part scrolls by itself. */
export function Shell({
  bar,
  rail,
  railLabel = 'Navigation',
  panel,
  panelLabel = 'Details',
  className,
  children,
  ...rest
}: ShellProps): ReactElement {
  const railId = useId();
  return (
    <div {...rest} className={cx('nd-shell', className)}>
      <RailContext value={rail ? railId : null}>{bar}</RailContext>
      {rail ? (
        // The browser opens and closes the drawer. On a wide screen the CSS shows it always.
        <section id={railId} popover="auto" className="nd-shell-rail" aria-label={railLabel}>
          {rail}
        </section>
      ) : null}
      <main className="nd-shell-main">{children}</main>
      {panel ? (
        <aside className="nd-shell-panel" aria-label={panelLabel}>
          {panel}
        </aside>
      ) : null}
    </div>
  );
}

export interface BarProps extends ComponentProps<'header'> {
  /** The name of the product and its icon. */
  brand?: ReactNode;
  /** The name of the button that opens the navigation on a narrow screen. */
  menuLabel?: string;
}

export function Bar({
  brand,
  menuLabel = 'Open navigation',
  className,
  children,
  ...rest
}: BarProps): ReactElement {
  const rail = use(RailContext);
  return (
    <header data-nd-look={useLook()} {...rest} className={cx('nd-bar', className)}>
      {rail ? (
        <IconButton label={menuLabel} popoverTarget={rail} className="nd-bar-menu">
          <MenuIcon />
        </IconButton>
      ) : null}
      {brand ? <div className="nd-bar-brand">{brand}</div> : null}
      {children}
    </header>
  );
}

/** Pushes what follows to the end of the line. */
export function Spacer(): ReactElement {
  return <span className="nd-spacer" />;
}

export interface NavProps extends ComponentProps<'nav'> {
  'aria-label': string;
}

/** Links to the main pages, in the bar. Set `aria-current="page"` on the link of this page. */
export function NavTabs({ className, ...rest }: NavProps): ReactElement {
  return <nav {...rest} className={cx('nd-nav-tabs', className)} />;
}

export interface NavListProps extends ComponentProps<'nav'> {
  /** The title above the list. It is also the name of the list. */
  title: string;
}

/** A list of links in the rail. */
export function NavList({ title, className, children, ...rest }: NavListProps): ReactElement {
  const id = useId();
  return (
    <nav {...rest} aria-labelledby={id} className={cx('nd-nav-list', className)}>
      <h2 id={id} className="nd-rail-title">
        {title}
      </h2>
      <ul>{children}</ul>
    </nav>
  );
}

export interface NavItemProps extends ComponentProps<'a'> {
  href: string;
  /** The page that the user looks at. */
  current?: boolean;
  /** A mark before the text, for example a `Dot`. */
  mark?: ReactNode;
  detail?: ReactNode;
}

export function NavItem({
  current = false,
  mark,
  detail,
  className,
  children,
  ...rest
}: NavItemProps): ReactElement {
  return (
    <li>
      <a {...rest} aria-current={current ? 'page' : undefined} className={cx('nd-nav-item', className)}>
        {mark}
        <span className="nd-nav-text">{children}</span>
        {detail === undefined ? null : <span className="nd-nav-detail">{detail}</span>}
      </a>
    </li>
  );
}

export interface GroupProps extends ComponentProps<'section'> {
  title: string;
  /** Things at the end of the title line, for example a `Tag`. */
  aside?: ReactNode;
  /** `large` is the title of a panel. */
  size?: 'medium' | 'large';
}

/** A titled part of the rail or of the panel. */
export function Group({
  title,
  aside,
  size = 'medium',
  className,
  children,
  ...rest
}: GroupProps): ReactElement {
  const id = useId();
  return (
    <section {...rest} aria-labelledby={id} className={cx('nd-group', className)} data-size={size}>
      <div className="nd-group-head">
        <h2 id={id} className={size === 'large' ? 'nd-group-title' : 'nd-rail-title'}>
          {title}
        </h2>
        {aside}
      </div>
      {children}
    </section>
  );
}

/** Buttons in one line. In a panel, they stay at the bottom. */
export function Actions({ className, ...rest }: ComponentProps<'div'>): ReactElement {
  return <div {...rest} className={cx('nd-actions', className)} />;
}
