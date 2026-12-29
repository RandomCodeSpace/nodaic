'use client';

import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type ForwardedRef,
  type ReactElement,
  type ReactNode,
  type RefObject,
} from 'react';
import { focusIsNowhere, popupIsOpen, useAlone, useFocusBack, useFocusInto, useInert } from './alone.ts';
import { IconButton } from './button.tsx';
import type { Name } from './closed-types.ts';
import { cx } from './cx.ts';
import { CloseIcon } from './icons.tsx';
import type { NativeProps } from './native-props.ts';
import { oneOf } from './one-of.ts';
import { PanelStandContext } from './panel-place.ts';
import { RailContext } from './rail-context.ts';
import { ResizeHandle, type ResizeMode, type ResizeRange } from './resize-handle.tsx';
import { useStoredSize } from './stored-size.ts';
import { useJoinedRef } from './use-joined-ref.ts';
import { useLayoutEffect } from './use-layout-effect.ts';
import { useStarted } from './use-started.ts';
import { withRef } from './with-ref.ts';
import { useWords } from './words.tsx';

/** Why a part opens or closes. `window` is a change of the width of the window, so do not store it as a choice. */
export interface WorkspaceChange {
  reason: 'press' | 'escape' | 'outside' | 'back' | 'window';
}

interface SidebarBase<Label extends string> {
  /** The name of the sidebar and of its line. */
  label: Name<Label>;
  content: ReactNode;
  /** What stays at the start while the sidebar is closed, for example a `RailButton`. It is 48 px wide. */
  rail?: ReactNode;
}

export type WorkspaceSidebar<Label extends string = string> = SidebarBase<Label> &
  (
    | { open?: never; defaultOpen?: boolean; onOpenChange?: (open: boolean, change: WorkspaceChange) => void }
    | { open: boolean; defaultOpen?: never; onOpenChange: (open: boolean, change: WorkspaceChange) => void }
  );

interface PanelBase<Label extends string> {
  /** The id of the content in the page. Each panel has its own one, and keeps its own place of reading. */
  id: string;
  /** The name of the panel and of its line. */
  label: Name<Label>;
  content: ReactNode;
  open: boolean;
  onOpenChange: (open: boolean, change: WorkspaceChange) => void;
  /** Runs when the panel is out of view. Then the application can take its content away. */
  onClosed?: () => void;
  /** The line above the content, for example tabs. Without it, the panel shows its name and a button that closes it. */
  header?: ReactNode;
  /** The id of the tab that shows this content. */
  tab?: string;
  /** Covers the content. The content keeps its width and its place of reading. */
  expanded?: boolean;
  /** Gets the focus after the closing if the element that opened the panel is gone. */
  focusFallback?: RefObject<HTMLElement | null>;
  /** In a narrow window, the Back button of the browser closes the panel. `false` stops this. */
  closeOnBack?: boolean;
}

/** A panel that is wider for some time. That ends when the user moves the line, or when the panel closes. */
type Wide = { wide?: never; onWideChange?: never } | { wide: boolean; onWideChange: (wide: boolean) => void };

export type WorkspacePanel<Label extends string = string> = PanelBase<Label> & Wide;

export interface WorkspaceBottom<Label extends string = string> {
  /** The name of the panel and of its line. */
  label: Name<Label>;
  content: ReactNode;
  /** It is open if you do not set this. */
  open?: boolean;
}

export interface WorkspaceProps<
  SidebarLabel extends string = string,
  PanelLabel extends string = string,
  BottomLabel extends string = string,
> extends NativeProps<'div'> {
  /** The navigation at the start. */
  sidebar?: WorkspaceSidebar<SidebarLabel>;
  /** The details at the end. In a narrow window they are above the content. */
  panel?: WorkspacePanel<PanelLabel>;
  /** A panel below the content, for example an output. */
  bottom?: WorkspaceBottom<BottomLabel>;
  /** The browser keeps the sizes of the user below this name. Without it, they are gone with the page. */
  storageKey?: string;
  /** `line` moves only the line in a drag, and changes the size at the end. Use it for content that is slow to draw. */
  resize?: ResizeMode;
}

/** How the sidebar stands: beside the content, beside it but closed at the start, over the content, or modal. */
type SidebarPlace = 'wide' | 'narrow' | 'over' | 'modal';
type PanelPlace = 'beside' | 'sheet' | 'full';

const places: readonly SidebarPlace[] = ['modal', 'over', 'narrow', 'wide'];

function sidebarPlace(width: number): SidebarPlace {
  if (width >= 960) return 'wide';
  if (width >= 760) return 'narrow';
  return width >= 481 ? 'over' : 'modal';
}

function onResize(run: () => void): () => void {
  window.addEventListener('resize', run);
  return () => window.removeEventListener('resize', run);
}

function limit(min: number, size: number, max: number): number {
  return Math.max(min, Math.min(size, max));
}

/** Gives the size to the CSS. A drag gives other ones, without React. */
function useSize(
  element: RefObject<HTMLElement | null>,
  size: number | undefined,
  present: boolean,
): (dragged?: number) => void {
  const show = useCallback(
    (dragged?: number) => {
      const next = dragged ?? size;
      element.current?.toggleAttribute('data-drag', dragged !== undefined);
      if (next === undefined) element.current?.style.removeProperty('--nd-size');
      else element.current?.style.setProperty('--nd-size', `${String(next)}px`);
    },
    [element, size],
  );
  useLayoutEffect(() => {
    if (present) show();
  }, [show, present]);
  return show;
}

/** Slides a panel in or out. `done` runs at the end, and not after `cancel`. */
function slide(element: HTMLElement, open: boolean, done?: () => void): Animation | undefined {
  if (document.hidden || matchMedia('(prefers-reduced-motion: reduce)').matches) {
    done?.();
    return undefined;
  }
  const { direction, transform } = getComputedStyle(element);
  const outside = `translateX(${direction === 'rtl' ? '-' : ''}100%)`;
  // A panel in the middle of a movement goes on from there.
  const here = transform === 'none' ? undefined : transform;
  const animation = element.animate(
    { transform: open ? [here ?? outside, 'none'] : [here ?? 'none', outside] },
    { duration: open ? 160 : 120, easing: 'cubic-bezier(0.2, 0, 0, 1)', fill: open ? 'none' : 'forwards' },
  );
  if (done) animation.addEventListener('finish', done);
  return animation;
}

const mark = 'ndSheet';

/** The part that made the present entry of the history. */
function entryOwner(): unknown {
  const state: unknown = history.state;
  return state instanceof Object && mark in state ? state[mark] : undefined;
}

/** While this is active, the history has one more entry. The Back button removes it. */
function useBack(active: boolean, id: string, close: () => void): void {
  const latest = useRef({ close, active });
  const mounted = useRef(false);
  useLayoutEffect(() => {
    latest.current = { close, active };
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  });
  useEffect(() => {
    if (!active) return undefined;
    if (entryOwner() !== id) history.pushState({ ...history.state, [mark]: id }, '');
    const back = (): void => {
      if (entryOwner() !== id) latest.current.close();
    };
    window.addEventListener('popstate', back);
    return () => {
      window.removeEventListener('popstate', back);
      // The part closed in a different way, so its entry must go too. A part that opens again at once keeps it.
      setTimeout(() => {
        if (!(mounted.current && latest.current.active) && entryOwner() === id) history.back();
      });
    };
  }, [active, id]);
}

/**
 * The frame of an application where the user decides how much room each part gets: a sidebar, the content, and a panel
 * for details. It fills the window, and each part scrolls by itself.
 */
export const Workspace = withRef(function Workspace<
  SidebarLabel extends string,
  PanelLabel extends string,
  BottomLabel extends string,
>(
  {
    sidebar,
    panel,
    bottom,
    storageKey,
    resize = 'live',
    className,
    children,
    ...rest
  }: WorkspaceProps<SidebarLabel, PanelLabel, BottomLabel>,
  ref: ForwardedRef<HTMLDivElement>,
): ReactElement {
  const id = useId();
  const words = useWords();
  const started = useStarted();
  const mode: ResizeMode = oneOf(resize, ['live', 'line'], 'live');
  const root = useRef<HTMLDivElement>(null);
  const joined = useJoinedRef(root, ref);
  const side = useRef<HTMLDivElement>(null);
  const rail = useRef<HTMLDivElement>(null);
  const bar = useRef<HTMLElement>(null);
  const area = useRef<HTMLDivElement>(null);
  const column = useRef<HTMLDivElement>(null);
  const below = useRef<HTMLElement>(null);
  const place = useRef<HTMLDivElement>(null);
  const aside = useRef<HTMLElement>(null);

  const key = (name: string): string | undefined => (storageKey ? `${storageKey}:${name}` : undefined);
  const [sideSize, setSideSize] = useStoredSize(key('sidebar'));
  const [panelSize, setPanelSize] = useStoredSize(key('panel'));
  const [bottomSize, setBottomSize] = useStoredSize(key('bottom'));
  const showSide = useSize(side, sideSize, Boolean(sidebar));
  const showPanel = useSize(place, panelSize, Boolean(panel));
  const showBottom = useSize(below, bottomSize, Boolean(bottom));

  // The sidebar
  const [ownOpen, setOwnOpen] = useState(sidebar?.defaultOpen ?? true);
  const sideAt = useSyncExternalStore(
    onResize,
    () => sidebarPlace(innerWidth),
    () => 'wide' as const,
  );
  // A narrower window closes the sidebar for a time. It is closed in the first picture, before the application knows it.
  const [settled, setSettled] = useState<SidebarPlace>('wide');
  const wanted = Boolean(sidebar) && (sidebar?.open ?? ownOpen);
  const sideOpen = wanted && places.indexOf(sideAt) >= places.indexOf(settled);
  const sideModal = sideOpen && sideAt === 'modal';
  const sideOver = sideOpen && (sideAt === 'over' || sideAt === 'modal');
  const sidebarChange = sidebar?.onOpenChange;
  const changeSide = useCallback(
    (open: boolean, reason: WorkspaceChange['reason']) => {
      setOwnOpen(open);
      sidebarChange?.(open, { reason });
    },
    [sidebarChange],
  );

  // The wide window gets the choice of the user back.
  const choice = useRef<boolean>(undefined);
  useLayoutEffect(() => {
    if (settled === sideAt) return;
    setSettled(sideAt);
    if (settled === 'wide') choice.current = wanted;
    const next = sideAt === 'wide' ? (choice.current ?? wanted) : sideOpen;
    if (next !== wanted) changeSide(next, 'window');
  }, [settled, sideAt, wanted, sideOpen, changeSide]);

  // The panel
  const open = panel?.open ?? false;
  const [gone, setGone] = useState(!open);
  if (open && gone) setGone(false);
  const railWidth = sidebar?.rail ? 48 : 0;
  const panelAt = useSyncExternalStore(
    onResize,
    (): PanelPlace => {
      const beside = sideOpen ? limit(240, sideSize ?? 320, innerWidth - 480) : railWidth;
      if (innerWidth >= Math.max(1280, Math.min(beside, 560) + 768)) return 'beside';
      return innerWidth < 960 ? 'full' : 'sheet';
    },
    () => 'beside' as const,
  );
  const sheet = open && panelAt !== 'beside';
  const expanded = open && Boolean(panel?.expanded);
  const latest = useRef({ panel, open, sideOver, changeSide });
  useLayoutEffect(() => {
    latest.current = { panel, open, sideOver, changeSide };
  });
  useBack(sheet && (panel?.closeOnBack ?? true), id, () =>
    latest.current.panel?.onOpenChange(false, { reason: 'back' }),
  );

  const before = typeof document === 'undefined' ? null : document.activeElement;
  useFocusBack(open, place, { before, fallback: () => [panel?.focusFallback?.current], always: true });
  useFocusBack(sideOpen, bar, {
    before,
    fallback: () => [...(root.current?.querySelectorAll('.nd-rail-button') ?? [])],
  });
  useInert(column, expanded);
  useInert(place, Boolean(panel) && !open);
  useAlone(place, sheet);
  useInert(bar, Boolean(sidebar) && !sideOpen);
  useInert(rail, railWidth > 0 && (sideOpen || sideAt === 'modal'));
  useAlone(side, sideModal);
  useFocusInto(open, place, {
    before,
    modal: sheet,
    covers: expanded,
    target: () => (sheet ? place : aside).current,
  });
  useFocusInto(sideOpen, bar, {
    before,
    modal: sideModal,
    target: () =>
      (sideModal ? null : bar.current?.querySelector<HTMLElement>('.nd-rail-button')) ?? bar.current,
  });

  const wasOpen = useRef(open);
  const moving = useRef<Animation>(undefined);
  useLayoutEffect(() => {
    if (wasOpen.current === open) return;
    wasOpen.current = open;
    if (!aside.current) {
      setGone(true);
      return;
    }
    const last = moving.current;
    moving.current = slide(
      aside.current,
      open,
      open
        ? undefined
        : () => {
            const now = latest.current.panel;
            setGone(true);
            if (now?.wide) now.onWideChange(false);
            now?.onClosed?.();
          },
    );
    last?.cancel();
  }, [open]);

  useEffect(() => {
    if (!open && !sideOver) return undefined;
    const from = performance.now();
    let popup = false;
    const first = (event: KeyboardEvent): void => {
      // The Escape key also closes the popup, so only the start of the event is the time to look.
      if (event.key === 'Escape' && root.current)
        popup = popupIsOpen(root.current, [place.current, bar.current]);
    };
    const last = (event: KeyboardEvent): void => {
      if (event.key !== 'Escape' || event.defaultPrevented || event.isComposing || popup) return;
      const now = latest.current;
      if (now.sideOver) now.changeSide(false, 'escape');
      else if (now.open && (focusIsNowhere() || place.current?.contains(document.activeElement)))
        now.panel?.onOpenChange(false, { reason: 'escape' });
      else return;
      event.preventDefault();
    };
    const press = (event: MouseEvent): void => {
      const now = latest.current;
      // The press that opened the sidebar also comes here.
      if (!now.sideOver || event.timeStamp < from || !(event.target instanceof Element)) return;
      if (root.current?.contains(event.target) && !bar.current?.contains(event.target))
        now.changeSide(false, 'outside');
    };
    window.addEventListener('keydown', first, true);
    window.addEventListener('keydown', last);
    window.addEventListener('click', press);
    return () => {
      window.removeEventListener('keydown', first, true);
      window.removeEventListener('keydown', last);
      window.removeEventListener('click', press);
    };
  }, [open, sideOver]);

  const inner = useMemo(
    () => ({ id: `${id}side`, open: sideOpen, toggle: () => latest.current.changeSide(!sideOpen, 'press') }),
    [id, sideOpen],
  );
  const alone = Boolean(sidebar) && (sideAt === 'modal' || (!sideOpen && !railWidth));
  const [positions] = useState(() => new Map<string, number>());

  return (
    <PanelStandContext.Provider value={panelAt === 'beside' ? 'beside' : 'sheet'}>
      <div
        {...rest}
        ref={joined}
        className={cx('nd-workspace', className)}
        data-started={started || undefined}
      >
        {sidebar ? (
          <RailContext.Provider value={inner}>
            <div
              ref={side}
              className="nd-workspace-side nd"
              data-place={sideAt}
              data-open={sideOpen || undefined}
              data-rail={railWidth > 0 || undefined}
            >
              {sidebar.rail ? (
                <div ref={rail} className="nd-workspace-rail nd">
                  {sidebar.rail}
                </div>
              ) : null}
              {sideModal ? <div className="nd-workspace-scrim nd" /> : null}
              <section
                ref={bar}
                id={inner.id}
                className="nd-workspace-sidebar nd"
                role={sideModal ? 'dialog' : undefined}
                aria-modal={sideModal || undefined}
                aria-label={sidebar.label}
              >
                <div className="nd-workspace-scroll nd">{sidebar.content}</div>
                {sideOpen && !sideOver ? (
                  <ResizeHandle
                    label={sidebar.label}
                    controls={inner.id}
                    edge="end"
                    mode={mode}
                    initial={{ size: 320, min: 240, max: 560 }}
                    read={() => range(bar.current, 'width', 240, Math.min(560, innerWidth - 480))}
                    watch={() => [root.current, bar.current]}
                    show={showSide}
                    commit={(size) => setSideSize(Math.round(size))}
                    reset={() => setSideSize(undefined)}
                  />
                ) : null}
              </section>
            </div>
          </RailContext.Provider>
        ) : null}
        <div ref={area} className="nd-workspace-area nd">
          <div ref={column} className="nd-workspace-column nd">
            <RailContext.Provider value={alone ? inner : null}>
              <main className="nd-workspace-main nd">{children}</main>
            </RailContext.Provider>
            {bottom ? (
              <section
                ref={below}
                id={`${id}bottom`}
                className="nd-workspace-bottom nd"
                aria-label={bottom.label}
                hidden={bottom.open === false}
              >
                <ResizeHandle
                  label={bottom.label}
                  controls={`${id}bottom`}
                  edge="top"
                  mode={mode}
                  initial={{ size: 120, min: 120, max: 120 }}
                  read={() => range(below.current, 'height', 120, (column.current?.clientHeight ?? 0) - 160)}
                  watch={() => [column.current, below.current]}
                  show={showBottom}
                  commit={(size) => setBottomSize(Math.round(size))}
                  reset={() => setBottomSize(undefined)}
                />
                <div className="nd-workspace-scroll nd">{bottom.content}</div>
              </section>
            ) : null}
          </div>
          {panel ? (
            <div
              ref={place}
              className="nd-workspace-place nd"
              hidden={gone && !open}
              data-place={panelAt}
              data-open={open || undefined}
              data-wide={panel.wide || undefined}
              data-expanded={panel.expanded || undefined}
              // An `aside` cannot be a dialog, so the element around it is.
              role={sheet ? 'dialog' : undefined}
              aria-modal={sheet || undefined}
              aria-label={sheet ? panel.label : undefined}
            >
              {sheet ? (
                // oxlint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-static-element-interactions -- the Escape key does the same
                <div
                  className="nd-workspace-scrim nd"
                  onClick={() => panel.onOpenChange(false, { reason: 'outside' })}
                />
              ) : null}
              <aside
                ref={aside}
                id={`${id}panel`}
                className="nd-workspace-panel nd"
                role={sheet ? 'presentation' : undefined}
                aria-label={sheet ? undefined : panel.label}
                tabIndex={sheet ? undefined : -1}
              >
                {open && !sheet && !expanded ? (
                  <ResizeHandle
                    label={panel.label}
                    controls={`${id}panel`}
                    edge="start"
                    mode={mode}
                    initial={{ size: 320, min: 320, max: 320 }}
                    read={() => range(aside.current, 'width', 320, (area.current?.clientWidth ?? 0) - 380)}
                    watch={() => [area.current, aside.current]}
                    show={showPanel}
                    commit={(size) => {
                      setPanelSize(Math.round(size));
                      place.current?.removeAttribute('data-drag');
                      if (panel.wide) panel.onWideChange(false);
                    }}
                    reset={() => {
                      setPanelSize(undefined);
                      if (panel.wide) panel.onWideChange(false);
                    }}
                  />
                ) : null}
                <div className="nd-workspace-head nd">
                  {panel.header ?? (
                    <div className="nd-workspace-title nd">
                      <span className="nd-workspace-name nd">{panel.label}</span>
                      <IconButton
                        label={words.close}
                        onClick={() => panel.onOpenChange(false, { reason: 'press' })}
                      >
                        <CloseIcon />
                      </IconButton>
                    </div>
                  )}
                </div>
                <PanelBody id={panel.id} tab={panel.tab} shown={!gone || open} positions={positions}>
                  {panel.content}
                </PanelBody>
              </aside>
            </div>
          ) : null}
        </div>
      </div>
    </PanelStandContext.Provider>
  );
});

function range(
  element: HTMLElement | null,
  side: 'width' | 'height',
  min: number,
  max: number,
): ResizeRange | undefined {
  if (!element) return undefined;
  return { size: element.getBoundingClientRect()[side], min, max: Math.max(min, max) };
}

interface PanelBodyProps {
  id: string;
  tab: string | undefined;
  shown: boolean;
  /** The place of reading of each panel. */
  positions: Map<string, number>;
  children: ReactNode;
}

/** The part of the panel that scrolls. */
function PanelBody({ id, tab, shown, positions, children }: PanelBodyProps): ReactElement {
  const element = useRef<HTMLDivElement>(null);
  /** The content can come later than the panel. Then this place waits for it. */
  const wanted = useRef<number>(undefined);

  useLayoutEffect(() => {
    const node = element.current;
    if (!node || !shown) return undefined;
    const go = (): void => {
      if (wanted.current === undefined) return;
      node.scrollTop = wanted.current;
      if (node.scrollTop >= wanted.current - 1) wanted.current = undefined;
    };
    wanted.current = positions.get(id) ?? 0;
    go();
    const sizes = new ResizeObserver(() => {
      go();
      // A part that scrolls needs a place in the order of the Tab key, so that the arrow keys scroll it.
      if (node.scrollHeight > node.clientHeight) node.tabIndex = 0;
      else node.removeAttribute('tabindex');
    });
    const follow = (): void => {
      sizes.disconnect();
      sizes.observe(node);
      for (const part of node.children) sizes.observe(part);
    };
    const parts = new MutationObserver(follow);
    follow();
    parts.observe(node, { childList: true });
    const user = (): void => {
      wanted.current = undefined;
    };
    const kinds = ['wheel', 'pointerdown', 'keydown'] as const;
    for (const kind of kinds) node.addEventListener(kind, user, { passive: true });
    return () => {
      sizes.disconnect();
      parts.disconnect();
      for (const kind of kinds) node.removeEventListener(kind, user);
    };
  }, [id, shown, positions]);

  return (
    <div
      ref={element}
      id={id}
      role={tab ? 'tabpanel' : undefined}
      aria-labelledby={tab}
      className="nd-workspace-scroll nd"
      onScroll={(event) => {
        // An event of an inner part, or of a panel that is out of view
        if (event.target !== event.currentTarget || !shown || wanted.current !== undefined) return;
        positions.set(id, event.currentTarget.scrollTop);
      }}
    >
      {children}
    </div>
  );
}
