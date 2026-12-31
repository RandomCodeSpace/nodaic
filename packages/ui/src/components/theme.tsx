'use client';

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactElement,
  type ForwardedRef,
} from 'react';
import { copyLook } from './copy-look.ts';
import { cx } from './cx.ts';
import { PortalContext } from './portal-context.ts';
import { useScrollMark } from './use-scroll-mark.ts';
import { withRef } from './with-ref.ts';
import type { NativeProps } from './native-props.ts';

export type Look = 'paper' | 'transit';
export type Scheme = 'light' | 'dark' | 'system';
export type Motion = 'full' | 'less' | 'steps' | 'none';

interface ThemeValue {
  look: Look;
  container: HTMLElement | null;
  /** The part in the top layer of the browser that has this theme in it. */
  layer: HTMLElement | null;
}

const ThemeContext = createContext<ThemeValue | null>(null);

/** Where a menu or a dialog must go, so that it keeps the look of the part that opened it. */
export function usePortalContainer(): HTMLElement | undefined {
  const near = useContext(PortalContext);
  const theme = useContext(ThemeContext);
  return near ?? theme?.container ?? undefined;
}

const never = (): (() => void) => () => undefined;

/**
 * The same place for a part that is there from the start. It is null on the server, in the first picture of a page from the
 * server, and until the `Theme` has its element.
 */
export function usePortalPlace(): HTMLElement | null {
  const near = useContext(PortalContext);
  const theme = useContext(ThemeContext);
  const here = useSyncExternalStore(
    never,
    () => true,
    () => false,
  );
  if (!here) return null;
  return near ?? (theme ? theme.container : document.body);
}

/** The look of the nearest `Theme`. It is undefined if only the `html` element has a look. */
export function useLook(): Look | undefined {
  return useContext(ThemeContext)?.look;
}

export interface ThemeProps extends NativeProps<'div'> {
  look: Look;
  /** Leave it out to keep the scheme of the page. */
  scheme?: Scheme;
  /**
   * Leave it out to follow the setting of the system. `full` moves also if the system wants less, and with `none`, the marks
   * of running work stand still too.
   */
  motion?: Motion;
}

/**
 * Gives one part of a page its own look or scheme. For a complete page, set `data-nd-look`,
 * `data-nd-scheme` and `data-nd-motion` on the `html` element. That needs no component.
 */
export const Theme = withRef(function Theme(
  { look, scheme, motion, className, children, ...rest }: ThemeProps,
  ref: ForwardedRef<HTMLDivElement>,
): ReactElement {
  useScrollMark();
  const near = useContext(PortalContext);
  const outer = useContext(ThemeContext);
  const layer = near ?? outer?.layer ?? null;
  const [container, setContainer] = useState<HTMLElement | null>(null);
  const stop = useRef<(() => void) | null>(null);
  const start = useCallback(
    (mark: HTMLElement | null) => {
      stop.current?.();
      stop.current = mark?.parentElement ? addContainer(mark.parentElement, layer, setContainer) : null;
    },
    [layer],
  );
  const theme = useMemo(() => ({ look, container, layer }), [look, container, layer]);
  return (
    <div
      {...rest}
      ref={ref}
      className={cx('nd-theme', className)}
      data-nd-look={look}
      data-nd-scheme={scheme}
      data-nd-motion={motion}
    >
      <ThemeContext.Provider value={theme}>
        <PortalContext.Provider value={null}>{children}</PortalContext.Provider>
      </ThemeContext.Provider>
      <div className="nd-part nd" ref={start} />
    </div>
  );
});

const portal = 'data-base-ui-portal';

/**
 * Popups cannot be in the theme. It is a stacking context, and a parent can cut or move what is in it.
 * So they go into an element at the end of the page, which has the same look, scheme, motion,
 * direction and language. It is made after the start, so the server HTML does not have it.
 */
function addContainer(
  part: HTMLElement,
  layer: HTMLElement | null,
  tell: (container: HTMLElement | null) => void,
): () => void {
  const container = document.createElement('div');
  container.className = 'nd-theme-popups nd';
  const copy = (): void => copyLook(part, container);
  copy();
  // A modal dialog around the theme hides the rest of the page from a screen reader. Base UI keeps only
  // what has this attribute and is beside its dialog.
  container.setAttribute(portal, '');
  (part.closest(`dialog, [${portal}]`) ?? layer ?? document.body).append(container);
  // These can also change without React.
  const observer = new MutationObserver(copy);
  observer.observe(document.documentElement, {
    subtree: true,
    attributeFilter: ['data-nd-look', 'data-nd-scheme', 'data-nd-motion', 'dir', 'lang'],
  });
  tell(container);
  return () => {
    observer.disconnect();
    container.remove();
    tell(null);
  };
}
