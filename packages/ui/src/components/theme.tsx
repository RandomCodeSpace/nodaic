'use client';

import {
  createContext,
  useContext,
  useMemo,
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
  const [container, setContainer] = useState<HTMLElement | null>(null);
  const theme = useMemo(() => ({ look, container }), [look, container]);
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
      <div ref={setContainer} />
    </div>
  );
});
