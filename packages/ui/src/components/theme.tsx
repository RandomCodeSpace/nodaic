'use client';

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useRef,
  useState,
  type ComponentProps,
  type ReactElement,
  type ForwardedRef,
} from 'react';
import { cx } from './cx.ts';
import { PortalContext } from './portal-context.ts';
import { withRef } from './with-ref.ts';

export type Look = 'paper' | 'transit';
export type Scheme = 'light' | 'dark' | 'system';

interface ThemeValue {
  look: string;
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

/** The look of the nearest `Theme`. It is undefined if only the `html` element has a look. */
export function useLook(): string | undefined {
  return useContext(ThemeContext)?.look;
}

export interface ThemeProps extends ComponentProps<'div'> {
  /** `paper`, `transit`, or the name of a look of your own. */
  look: Look | (string & {});
  /** Leave it out to keep the scheme of the page. */
  scheme?: Scheme;
}

/**
 * Gives one part of a page its own look or scheme. For a complete page, set `data-nd-look` and
 * `data-nd-scheme` on the `html` element. That needs no component.
 */
export const Theme = withRef(function Theme(
  { look, scheme, className, children, ...rest }: ThemeProps,
  ref: ForwardedRef<HTMLDivElement>,
): ReactElement {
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
    >
      <ThemeContext.Provider value={theme}>
        <PortalContext.Provider value={null}>{children}</PortalContext.Provider>
      </ThemeContext.Provider>
      <div ref={start} />
    </div>
  );
});

const portal = 'data-base-ui-portal';

/**
 * Popups cannot be in the theme. It is a stacking context, and a parent can cut or move what is in it.
 * So they go into an element at the end of the page, which has the same look, scheme, direction and
 * language. It is made after the start, so the server HTML does not have it.
 */
function addContainer(
  part: HTMLElement,
  layer: HTMLElement | null,
  tell: (container: HTMLElement | null) => void,
): () => void {
  const container = document.createElement('div');
  container.className = 'nd-theme-popups';
  const copy = (): void => {
    const { colorScheme, direction } = getComputedStyle(part);
    const dark = colorScheme.includes('dark');
    set(container, 'data-nd-look', part.dataset['ndLook']);
    // The scheme can come from an outer theme, from the bar of Transit or from the page.
    set(container, 'data-nd-scheme', dark ? (colorScheme.includes('light') ? 'system' : 'dark') : 'light');
    set(container, 'dir', direction);
    set(container, 'lang', part.closest<HTMLElement>('[lang]')?.lang);
  };
  copy();
  // A modal dialog around the theme hides the rest of the page from a screen reader. Base UI keeps only
  // what has this attribute and is beside its dialog.
  container.setAttribute(portal, '');
  (part.closest(`dialog, [${portal}]`) ?? layer ?? document.body).append(container);
  // These can also change without React.
  const observer = new MutationObserver(copy);
  observer.observe(document.documentElement, {
    subtree: true,
    attributeFilter: ['data-nd-look', 'data-nd-scheme', 'dir', 'lang'],
  });
  tell(container);
  return () => {
    observer.disconnect();
    container.remove();
    tell(null);
  };
}

function set(element: HTMLElement, name: string, value: string | undefined): void {
  if (value === undefined) element.removeAttribute(name);
  // The same value again would tell each observer.
  else if (element.getAttribute(name) !== value) element.setAttribute(name, value);
}
