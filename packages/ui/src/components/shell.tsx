'use client';

import {
  createContext,
  useContext,
  useEffect,
  useId,
  useMemo,
  useState,
  type ForwardedRef,
  type ReactElement,
  type ReactNode,
} from 'react';
import { IconButton, type IconButtonProps } from './button.tsx';
import { cx } from './cx.ts';
import { MenuIcon } from './icons.tsx';
import { PortalContext } from './portal-context.ts';
import { useLook } from './theme.tsx';
import { withRef } from './with-ref.ts';
import { useWords } from './words.tsx';
import type { NativeProps } from './native-props.ts';

interface RailValue {
  id: string;
  /** Only a `Workspace` has these. Without them, the browser opens the rail as a popover. */
  open?: boolean;
  toggle?: () => void;
}

/** The part that a `RailButton` opens. It is null if there is nothing to open. */
export const RailContext = createContext<RailValue | null>(null);

interface ShellBase extends NativeProps<'div'> {
  /** The line at the top. Use `Bar`, or your own element with a `RailButton`. */
  bar?: ReactNode;
}

type Rail =
  | {
      /** What is at the start of the page: the navigation. It is a drawer on a narrow screen. */
      rail: ReactNode;
      railLabel?: string;
    }
  | { rail?: never; railLabel?: never };

type Panel =
  | {
      /** What is at the end of the page: the details. It goes below the content on a narrow screen. */
      panel: ReactNode;
      panelLabel?: string;
    }
  | { panel?: never; panelLabel?: never };

export type ShellProps = ShellBase & Rail & Panel;

/** The frame of an application. It fills the window, and each part scrolls by itself. */
export const Shell = withRef(function Shell(
  { bar, rail, railLabel, panel, panelLabel, className, children, ...rest }: ShellProps,
  ref: ForwardedRef<HTMLDivElement>,
): ReactElement {
  const words = useWords();
  const railId = useId();
  const railValue = useMemo(() => ({ id: railId }), [railId]);
  const [drawer, setDrawer] = useState<HTMLElement | null>(null);
  const [layer, setLayer] = useState<HTMLElement | null>(null);
  const [raised, setRaised] = useState(false);
  // An open drawer must not stay above the page when the window gets wide. 60rem is also in shell.css.
  useEffect(() => {
    const wide = matchMedia('(min-width: 60rem)');
    const close = (): void => {
      if (wide.matches && drawer?.matches(':popover-open')) drawer.hidePopover();
    };
    // An open drawer is above everything, so the popups of the rail must be inside it.
    const toggle = (event: Event): void => setRaised('newState' in event && event.newState === 'open');
    wide.addEventListener('change', close);
    drawer?.addEventListener('toggle', toggle);
    return () => {
      wide.removeEventListener('change', close);
      drawer?.removeEventListener('toggle', toggle);
    };
  }, [drawer]);
  return (
    <div
      {...rest}
      ref={ref}
      className={cx('nd-shell', className)}
      data-bar={bar ? true : undefined}
      data-rail={rail ? true : undefined}
      data-panel={panel ? true : undefined}
    >
      <RailContext.Provider value={rail ? railValue : null}>{bar}</RailContext.Provider>
      {rail ? (
        // The browser opens and closes the drawer. On a wide screen the CSS shows it always.
        <section
          ref={setDrawer}
          id={railId}
          popover="auto"
          className="nd-shell-rail"
          aria-label={railLabel ?? words.navigation}
        >
          <PortalContext.Provider value={raised ? layer : null}>{rail}</PortalContext.Provider>
          <div ref={setLayer} className="nd-shell-layer" />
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

/**
 * Opens the rail of the `Shell` around it. It is visible only on a narrow screen. In a `Workspace`, it opens and closes
 * the sidebar, and in the content it is visible only if nothing of the sidebar is.
 */
export const RailButton = withRef(function RailButton(
  { label, className, onClick, ...rest }: RailButtonProps,
  ref: ForwardedRef<HTMLButtonElement>,
): ReactElement | null {
  const words = useWords();
  const rail = useContext(RailContext);
  if (!rail) return null;
  return (
    <IconButton
      {...rest}
      ref={ref}
      label={label ?? (rail.open ? words.closeNavigation : words.openNavigation)}
      {...(rail.toggle
        ? { 'aria-expanded': rail.open, 'aria-controls': rail.id }
        : { popoverTarget: rail.id })}
      onClick={(event) => {
        onClick?.(event);
        if (!event.defaultPrevented) rail.toggle?.();
      }}
      className={cx('nd-rail-button', className)}
    >
      <MenuIcon />
    </IconButton>
  );
});

export interface BarProps extends NativeProps<'header'> {
  /** The name of the product and its icon. */
  brand?: ReactNode;
}

export const Bar = withRef(function Bar(
  { brand, className, children, ...rest }: BarProps,
  ref: ForwardedRef<HTMLElement>,
): ReactElement {
  return (
    <header data-nd-look={useLook()} {...rest} ref={ref} className={cx('nd-bar', className)}>
      <RailButton />
      {brand ? <div className="nd-bar-brand">{brand}</div> : null}
      {children}
    </header>
  );
});

/** Pushes what follows to the end of the line. */
export function Spacer(): ReactElement {
  return <span className="nd-spacer" />;
}
