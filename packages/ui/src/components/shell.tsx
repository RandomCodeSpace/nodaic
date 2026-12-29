'use client';

import {
  createContext,
  useContext,
  useEffect,
  useId,
  useRef,
  type ComponentProps,
  type ForwardedRef,
  type ReactElement,
  type ReactNode,
} from 'react';
import { IconButton, type IconButtonProps } from './button.tsx';
import { cx } from './cx.ts';
import { MenuIcon } from './icons.tsx';
import { useLook } from './theme.tsx';
import { withRef } from './with-ref.ts';
import { useWords } from './words.tsx';

const RailContext = createContext<string | null>(null);

export interface ShellProps extends ComponentProps<'div'> {
  /** The line at the top. Use `Bar`, or your own element with a `RailButton`. */
  bar?: ReactNode;
  /** What is at the start of the page: the navigation. It is a drawer on a narrow screen. */
  rail?: ReactNode;
  railLabel?: string;
  /** What is at the end of the page: the details. It goes below the content on a narrow screen. */
  panel?: ReactNode;
  panelLabel?: string;
}

/** The frame of an application. It fills the window, and each part scrolls by itself. */
export const Shell = withRef(function Shell(
  { bar, rail, railLabel, panel, panelLabel, className, children, ...rest }: ShellProps,
  ref: ForwardedRef<HTMLDivElement>,
): ReactElement {
  const words = useWords();
  const railId = useId();
  const drawer = useRef<HTMLElement>(null);
  // An open drawer must not stay above the page when the window gets wide. 60rem is also in shell.css.
  useEffect(() => {
    const wide = matchMedia('(min-width: 60rem)');
    const close = (): void => {
      if (wide.matches && drawer.current?.matches(':popover-open')) drawer.current.hidePopover();
    };
    wide.addEventListener('change', close);
    return () => {
      wide.removeEventListener('change', close);
    };
  }, []);
  return (
    <div
      {...rest}
      ref={ref}
      className={cx('nd-shell', className)}
      data-bar={bar ? true : undefined}
      data-rail={rail ? true : undefined}
      data-panel={panel ? true : undefined}
    >
      <RailContext.Provider value={rail ? railId : null}>{bar}</RailContext.Provider>
      {rail ? (
        // The browser opens and closes the drawer. On a wide screen the CSS shows it always.
        <section
          ref={drawer}
          id={railId}
          popover="auto"
          className="nd-shell-rail"
          aria-label={railLabel ?? words.navigation}
        >
          {rail}
        </section>
      ) : null}
      <main className="nd-shell-main">{children}</main>
      {panel ? (
        <aside className="nd-shell-panel" aria-label={panelLabel ?? words.details}>
          {panel}
        </aside>
      ) : null}
    </div>
  );
});

export type RailButtonProps = Partial<Omit<IconButtonProps, 'children'>>;

/** Opens the rail of the `Shell` around it. It is visible only on a narrow screen. */
export const RailButton = withRef(function RailButton(
  { label, className, ...rest }: RailButtonProps,
  ref: ForwardedRef<HTMLButtonElement>,
): ReactElement | null {
  const words = useWords();
  const rail = useContext(RailContext);
  if (!rail) return null;
  return (
    <IconButton
      {...rest}
      ref={ref}
      label={label ?? words.openNavigation}
      popoverTarget={rail}
      className={cx('nd-rail-button', className)}
    >
      <MenuIcon />
    </IconButton>
  );
});

export interface BarProps extends ComponentProps<'header'> {
  /** The name of the product and its icon. */
  brand?: ReactNode;
  /** The name of the button that opens the navigation on a narrow screen. */
  menuLabel?: string;
}

export const Bar = withRef(function Bar(
  { brand, menuLabel, className, children, ...rest }: BarProps,
  ref: ForwardedRef<HTMLElement>,
): ReactElement {
  return (
    <header data-nd-look={useLook()} {...rest} ref={ref} className={cx('nd-bar', className)}>
      <RailButton {...(menuLabel ? { label: menuLabel } : {})} />
      {brand ? <div className="nd-bar-brand">{brand}</div> : null}
      {children}
    </header>
  );
});

/** Pushes what follows to the end of the line. */
export function Spacer(): ReactElement {
  return <span className="nd-spacer" />;
}
