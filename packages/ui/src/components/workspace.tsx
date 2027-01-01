'use client';

import {
  useCallback,
  useContext,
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
import { onPage } from './page-events.ts';
import {
  focusIsNowhere,
  isShown,
  isUsable,
  popupIsOpen,
  useAlone,
  useFocusBack,
  useFocusInto,
  useInert,
  useShown,
} from './alone.ts';
import { useBackButton } from './back-button.ts';
import { CloseButton } from './close-button.tsx';
import type { Name } from './closed-types.ts';
import { cx } from './cx.ts';
import { useNativePopups } from './native-popup.ts';
import type { NativeProps } from './native-props.ts';
import { standInView, followKeyboard } from './keyboard.ts';
import { holdsText } from './holds-text.ts';
import { canLeaveOut, isOff } from './off.ts';
import { oneOf } from './one-of.ts';
import { PanelContext } from './panel-place.ts';
import { RailContext } from './rail-context.ts';
import { ResizeLine, type ResizeMode, type ResizeRange } from './resize-line.tsx';
import { useScrollMark } from './use-scroll-mark.ts';
import { useStoredSize } from './stored-size.ts';
import { useEdge } from './use-edge.ts';
import { ScrollMore, type MoreBelow } from './scroll-more.tsx';
import { useJoinedRef } from './use-joined-ref.ts';
import { useLayoutEffect } from './use-layout-effect.ts';
import { useStarted } from './use-started.ts';
import { withRef } from './with-ref.ts';
import { WorkspaceContext, type OuterWorkspace } from './workspace-context.ts';

/**
 * Why a part opens or closes. `window`: the window has not enough room for the part, or has it again. This is a change of its
 * width, or a panel that opens or closes beside a sidebar with a rail. So do not store it as a choice.
 */
export interface WorkspaceChange {
  reason: 'press' | 'escape' | 'outside' | 'back' | 'window';
}

interface SidebarBase<Label extends string> {
  /** The name of the sidebar and of its line. */
  label: Name<Label>;
  content: ReactNode;
  /** Says "More below" at the lower edge while something is there, or your words. A press goes on by one view. */
  more?: MoreBelow;
  /**
   * What stays at the start while the sidebar is closed, for example a `RailButton`. It is 48 px wide. In a window below
   * 1400 px, the sidebar becomes this rail when the panel opens, and comes back after it. The panel of a `Workspace` in the
   * content does the same.
   */
  rail?: ReactNode;
  /** On a phone, the Back button of the browser closes the sidebar. `false` stops this. */
  closeOnBack?: boolean;
}

type SidebarSize =
  | {
      size?: never;
      /** The first width in pixels, for a user who did not choose one yet. */
      defaultSize?: number;
      /** The user changed the width: at the end of a drag, and for each key. */
      onSizeChange?: (size: number) => void;
    }
  | {
      /** The width in pixels. Your application keeps it, for example to use it on a page without this sidebar too. */
      size: number;
      defaultSize?: never;
      onSizeChange: (size: number) => void;
    };

export type WorkspaceSidebar<Label extends string = string> = SidebarBase<Label> &
  SidebarSize &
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
  /** Says "More below" at the lower edge while something is there, or your words. A press goes on by one view. */
  more?: MoreBelow;
  open: boolean;
  onOpenChange: (open: boolean, change: WorkspaceChange) => void;
  /** Runs when the panel is out of view. Then the application can take its content away. */
  onClosed?: () => void;
  /**
   * The line above the content, for example tabs. Without it, the panel shows its name and a button that closes it. With
   * `false`, there is no line, and the content brings its own head. In each case, put a button in it that closes the panel.
   */
  header?: ReactNode;
  /** The id of the tab that shows this content. */
  tab?: string;
  /**
   * Covers the content, and in a `Workspace` in a different one also the sidebar around it. With `content`, each sidebar stays
   * in use. All parts below keep their sizes and their places of reading.
   */
  expanded?: boolean | 'content';
  /** Gets the focus after the closing if the element that opened the panel is gone. */
  focusFallback?: RefObject<HTMLElement | null>;
  /** In a narrow window, the Back button of the browser closes the panel. `false` stops this. */
  closeOnBack?: boolean;
  /** The first width in pixels, for a user who did not choose one yet. */
  defaultSize?: number;
}

/** A panel that is wider for some time. That ends when the user moves the line, or when the panel closes. */
type Wide = { wide?: never; onWideChange?: never } | { wide: boolean; onWideChange: (wide: boolean) => void };

export type WorkspacePanel<Label extends string = string> = PanelBase<Label> & Wide;

export interface WorkspaceBottom<Label extends string = string> {
  /** The name of the panel and of its line. */
  label: Name<Label>;
  content: ReactNode;
  /** Says "More below" at the lower edge while something is there, or your words. A press goes on by one view. */
  more?: MoreBelow;
  /** It is open if you do not set this. */
  open?: boolean;
  /** The first height in pixels, for a user who did not choose one yet. */
  defaultSize?: number;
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
  /**
   * The browser keeps the sizes of the user below this name: `<storageKey>:sidebar`, `<storageKey>:panel` and
   * `<storageKey>:bottom`, in pixels. Without it, they are gone with the page. A `size` of the sidebar takes the place of its one.
   */
  storageKey?: string;
  /** `line` moves only the line in a drag, and changes the size at the end. Use it for content that is slow to draw. */
  resize?: ResizeMode;
}

/** How the sidebar stands: beside the content, beside it but closed at the start, over the content, or modal. */
type SidebarPlace = 'wide' | 'narrow' | 'over' | 'modal';
type PanelPlace = 'beside' | 'sheet' | 'full';

const places: readonly SidebarPlace[] = ['modal', 'over', 'narrow', 'wide'];

/** The width of a sidebar if nobody chose one. The CSS has it too. */
const normalSide = 320;

/** From here on, the window has room for a sidebar and a panel beside the content. */
const roomForAll = 1400;

/** A panel is beside the content, but there is not enough room for the sidebar too. */
const isTight = (width: number): boolean => innerWidth >= 1280 && width < roomForAll;

/** `folds`: a panel is open beside the content, so the sidebar gives way as in a narrower window. */
function sidebarPlace(width: number, folds: boolean): SidebarPlace {
  if (width >= 960) return folds && isTight(width) ? 'narrow' : 'wide';
  if (width >= 760) return 'narrow';
  return width >= 481 ? 'over' : 'modal';
}

const onResize = (run: () => void): (() => void) => onPage('resize', run);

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

/**
 * Marks the panes around an inner workspace that covers more than its place, because these panes must not hold it. A pane can
 * have more than one inner workspace. TRAP: a new mark gives the pane a new layout, so it comes only with the first cover, and
 * then it stays.
 */
function useNested(root: RefObject<HTMLElement | null>, covers: boolean): void {
  const [needs, setNeeds] = useState(covers);
  if (covers && !needs) setNeeds(true);
  useLayoutEffect(() => {
    if (!needs) return undefined;
    const panes: HTMLElement[] = [];
    let pane = root.current?.closest<HTMLElement>('.nd-workspace-main, .nd-workspace-scroll');
    while (pane) {
      panes.push(pane);
      pane = pane.parentElement?.closest<HTMLElement>('.nd-workspace-main, .nd-workspace-scroll');
    }
    const count = (step: number): void => {
      for (const { dataset } of panes) {
        const next = Number(dataset['nested'] ?? 0) + step;
        if (next > 0) dataset['nested'] = String(next);
        else delete dataset['nested'];
      }
    };
    count(1);
    return () => count(-1);
  }, [root, needs]);
}

/**
 * True while a panel of a workspace in the content is open. TRAP: when an `Activity` hides or shows this workspace with its
 * content, all of them end and come again. Between that, nothing must change: the sidebar would open and close for nothing.
 * React ends the effect here before the ones of the content, and starts it after them.
 */
function useInnerPanels(): [boolean, (inner: object) => () => void] {
  const [any, setAny] = useState(false);
  const here = useRef(false);
  const panels = useRef(new Set<object>());
  const look = useCallback(() => {
    if (here.current) setAny(panels.current.size > 0);
  }, []);
  useLayoutEffect(() => {
    here.current = true;
    look();
    return () => {
      here.current = false;
    };
  }, [look]);
  const join = useCallback(
    (inner: object) => {
      const { current: all } = panels;
      all.add(inner);
      look();
      return () => {
        all.delete(inner);
        look();
      };
    },
    [look],
  );
  return [any, join];
}

/** Tells the workspace around this one that a panel is open. A hidden document keeps its panel open, but it takes no room. */
function useJoin(root: RefObject<HTMLElement | null>, join: OuterWorkspace['join'], open: boolean): void {
  const active = open && join !== undefined;
  const seen = useShown(root, active);
  useLayoutEffect(() => {
    // Before the first picture, only the attributes say it. A question for the styles would do all of the page at the start.
    if (!active || !root.current || !(seen ?? !root.current.closest('[hidden], [inert=""]')))
      return undefined;
    return join(root);
  }, [root, join, active, seen]);
}

/** Keeps a panel over the complete outer workspace. The parts between them scroll and cut, so it has a fixed place. */
function useCover(
  element: RefObject<HTMLElement | null>,
  outer: RefObject<HTMLElement | null> | undefined,
  active: boolean,
): void {
  useLayoutEffect(() => {
    const around = outer?.current;
    if (!active || !around) return undefined;
    const follow = (): void => {
      const { top, right, bottom, left } = around.getBoundingClientRect();
      const { clientWidth, clientHeight } = document.documentElement;
      const inset = [top, clientWidth - right, clientHeight - bottom, left];
      element.current?.style.setProperty('--nd-cover', inset.map((side) => `${String(side)}px`).join(' '));
    };
    const scroll = ({ target }: Event): void => {
      if (target instanceof Node && target.contains(around)) follow();
    };
    follow();
    const sizes = new ResizeObserver(follow);
    sizes.observe(around);
    const ends = [onPage('resize', follow), onPage('scroll', scroll)];
    const keyboard = followKeyboard(follow);
    return () => {
      keyboard();
      sizes.disconnect();
      for (const end of ends) end();
    };
  }, [element, outer, active]);
}

/**
 * The frame of an application where the user decides how much room each part gets: a sidebar, the content, and a panel
 * for details. It fills the window, and each part scrolls by itself. In the content of a different `Workspace`, it fills
 * its place there.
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
  useScrollMark();
  const id = useId();
  const started = useStarted();
  useNativePopups();
  const mode: ResizeMode = oneOf(resize, ['live', 'line'], 'live');
  const root = useRef<HTMLDivElement>(null);
  const joined = useJoinedRef(root, ref);
  const side = useRef<HTMLDivElement>(null);
  const rail = useRef<HTMLDivElement>(null);
  const bar = useRef<HTMLElement>(null);
  const area = useRef<HTMLDivElement>(null);
  const column = useRef<HTMLDivElement>(null);
  const main = useRef<HTMLDivElement>(null);
  const below = useRef<HTMLElement>(null);
  const place = useRef<HTMLDivElement>(null);
  const aside = useRef<HTMLElement>(null);
  const head = useRef<HTMLDivElement>(null);
  const outer = useContext(WorkspaceContext);
  const taken = outer?.taken ?? 0;
  const key = (name: string, part: unknown): string | undefined =>
    storageKey && part ? `${storageKey}:${name}` : undefined;
  const givenSize = sidebar?.size;
  const [keptSize, setKeptSize] = useStoredSize(
    key('sidebar', sidebar && givenSize === undefined),
    sidebar?.defaultSize,
  );
  const sideSize = givenSize ?? keptSize;
  const [panelSize, setPanelSize] = useStoredSize(key('panel', panel), panel?.defaultSize);
  const [bottomSize, setBottomSize] = useStoredSize(key('bottom', bottom), bottom?.defaultSize);
  const showSide = useSize(side, sideSize, Boolean(sidebar));
  const sizeSide = (size?: number): void => {
    if (givenSize === undefined) setKeptSize(size);
    // The application can refuse the new width, and then it draws nothing.
    else showSide();
    sidebar?.onSizeChange?.(size ?? normalSide);
  };
  const showPanel = useSize(place, panelSize, Boolean(panel));
  const showBottom = useSize(below, bottomSize, Boolean(bottom));
  useLeastMain(main, Boolean(bottom) && bottom?.open !== false);

  const inside = outer !== null;
  useLayoutEffect(() => (inside || !root.current ? undefined : standInView(root.current)), [inside]);

  const open = panel?.open ?? false;
  const railWidth = sidebar?.rail ? 48 : 0;

  // The sidebar
  const [innerOpen, joinInner] = useInnerPanels();
  const folds = (open || innerOpen) && railWidth > 0;
  const [ownOpen, setOwnOpen] = useState(sidebar?.defaultOpen ?? true);
  const sideAt = useSyncExternalStore(
    onResize,
    () => sidebarPlace(innerWidth - taken, folds),
    () => 'wide' as const,
  );
  // TRAP: a value here gives all elements of the sidebar their styles again, so 0 is not written.
  useLayoutEffect(() => {
    if (taken > 0) side.current?.style.setProperty('--nd-taken', `${String(taken)}px`);
    else side.current?.style.removeProperty('--nd-taken');
  }, [taken]);
  // A narrower window closes the sidebar for a time. It is closed in the first picture, before the application knows it.
  const [settled, setSettled] = useState<SidebarPlace>('wide');
  /** What the user chose while there was room for it. It comes back with the room. */
  const [choice, setChoice] = useState<boolean>();
  const wanted = Boolean(sidebar) && (sidebar?.open ?? ownOpen);
  const sideOpen =
    settled !== 'wide' && sideAt === 'wide'
      ? Boolean(sidebar) && (choice ?? wanted)
      : wanted && places.indexOf(sideAt) >= places.indexOf(settled);
  const sideOver = sideOpen && (sideAt === 'over' || sideAt === 'modal');
  const sidebarChange = sidebar?.onOpenChange;
  const changeSide = useCallback(
    (next: boolean, reason: WorkspaceChange['reason']) => {
      setOwnOpen(next);
      // Only an open panel took the room, and the user decides about it now.
      if (reason === 'press' && innerWidth - taken >= 960) setChoice(next);
      sidebarChange?.(next, { reason });
    },
    [sidebarChange, taken],
  );

  useLayoutEffect(() => {
    if (settled === sideAt) return;
    setSettled(sideAt);
    if (settled === 'wide') setChoice(wanted);
    if (sideOpen !== wanted) changeSide(sideOpen, 'window');
  }, [settled, sideAt, wanted, sideOpen, changeSide]);

  // The panel
  const sidebars = useSyncExternalStore(
    onResize,
    () => {
      if (!sidebar || sideAt === 'modal') return taken;
      if (!sideOpen || sideAt === 'over') return taken + railWidth;
      return taken + limit(240, Math.min(sideSize ?? normalSide, 560), innerWidth - taken - 480);
    },
    () => taken,
  );
  const outerRoot = outer?.root ?? root;
  const tight = useSyncExternalStore(
    onResize,
    () => railWidth > 0 && isTight(innerWidth - taken),
    () => false,
  );
  const join = tight || outer?.join ? joinInner : undefined;
  const around = useMemo(() => ({ root: outerRoot, taken: sidebars, join }), [outerRoot, sidebars, join]);
  useJoin(root, outer?.join, open || innerOpen);
  const panelAt = useSyncExternalStore(
    onResize,
    (): PanelPlace => {
      if (innerWidth >= Math.max(1280, sidebars + 768)) return 'beside';
      return innerWidth < 960 ? 'full' : 'sheet';
    },
    () => 'beside' as const,
  );
  const expanded = open && Boolean(panel?.expanded);
  // The panel of an inner workspace covers all of the outer one.
  const covering = Boolean(outer && expanded) && panel?.expanded !== 'content' && panelAt === 'beside';
  // A hidden document keeps its panel open, but it uses no key, no focus and no history. Only a part that covers something
  // follows this. All others ask at the time of an event, so the start of a workspace needs one picture.
  const covers = (open && (covering || panelAt !== 'beside')) || (sideOpen && sideAt === 'modal');
  useNested(root, covers);
  const seen = useShown(root, covers);
  const shown = seen === true;
  const isSeen = (): boolean => seen ?? (root.current !== null && isShown(root.current));
  const sheet = shown && open && panelAt !== 'beside';
  const sideModal = shown && sideOpen && sideAt === 'modal';
  const lies = sheet || expanded;
  const latest = useRef({ panel, open, sheet, lies, sideOver, changeSide, isSeen });
  useLayoutEffect(() => {
    latest.current = { panel, open, sheet, lies, sideOver, changeSide, isSeen };
  });
  useBackButton(sideModal && (sidebar?.closeOnBack ?? true), () => latest.current.changeSide(false, 'back'));
  useBackButton(sheet && (panel?.closeOnBack ?? true), () =>
    latest.current.panel?.onOpenChange(false, { reason: 'back' }),
  );

  const before = typeof document === 'undefined' ? null : document.activeElement;
  useFocusBack(open, place, {
    before,
    isSeen,
    fallback: () => [panel?.focusFallback?.current],
    always: true,
  });
  // Nobody opened the panel, or that control is gone. The focus must not go to the page.
  useLayoutEffect(() => {
    if (!open && place.current?.contains(document.activeElement) && latest.current.isSeen())
      main.current?.closest('main')?.focus({ preventScroll: true });
  }, [open]);
  useFocusBack(sideOpen, bar, {
    before,
    isSeen,
    fallback: () => [...(root.current?.querySelectorAll('.nd-rail-button') ?? [])],
  });
  useInert(column, expanded);
  useInert(place, Boolean(panel) && !open);
  useAlone(place, sheet);
  useAlone(place, shown && open && covering, outerRoot);
  useCover(aside, outer?.root, shown && covering && open);
  // `inert` gives each element in the sidebar its styles again, so it is only for a browser that cannot leave out the content.
  useInert(bar, Boolean(sidebar) && !sideOpen && !canLeaveOut());
  useInert(rail, railWidth > 0 && (sideOpen || sideAt === 'modal'));
  useAlone(side, sideModal);
  useFocusInto(open, place, {
    before,
    shown: covers ? seen : true,
    isSeen,
    modal: sheet,
    covers: expanded,
    target: () => (sheet ? place : aside).current,
  });
  useFocusInto(sideOpen, bar, {
    before,
    shown: covers ? seen : true,
    isSeen,
    modal: sideModal,
    target: () =>
      (sideModal ? null : bar.current?.querySelector<HTMLElement>('.nd-rail-button')) ?? bar.current,
  });

  /** The last thing that the person did was in the panel: a press, or the focus. */
  const inPanel = useRef(false);
  const wasOpen = useRef(open);
  useLayoutEffect(() => {
    if (wasOpen.current === open) return;
    wasOpen.current = open;
    if (!open) inPanel.current = false;
    if (open || !aside.current) return;
    const now = latest.current.panel;
    if (now?.wide) now.onWideChange(false);
    now?.onClosed?.();
  }, [open]);

  useEffect(() => {
    if (!open && !sideOver) return undefined;
    const from = performance.now();
    let popup = false;
    const first = (event: KeyboardEvent): void => {
      // The Escape key also closes the popup, so only the start of the event is the time to look.
      if (event.key === 'Escape' && root.current)
        popup =
          !isShown(root.current) ||
          popupIsOpen(root.current) ||
          innerPanelIsOpen(root.current, place.current) ||
          // A part of the workspace around it is above it.
          isOff(root.current);
    };
    const last = (event: KeyboardEvent): void => {
      if (event.key !== 'Escape' || event.defaultPrevented || event.isComposing || popup) return;
      const now = latest.current;
      // A sheet is above the sidebar.
      if (now.sideOver && !now.sheet) now.changeSide(false, 'escape');
      // An application can hide the control with the focus. WebKit takes the focus away only some pictures later.
      else if (
        now.open &&
        // As in an `InlineForm`: Escape does not take the words of a person away.
        !holdsText(event.target) &&
        // After a press on words, or without its control, the focus is nowhere. A reader of the content keeps the panel.
        (place.current?.contains(document.activeElement) ||
          ((now.lies || inPanel.current) && (focusIsNowhere() || !isUsable(document.activeElement))))
      )
        now.panel?.onOpenChange(false, { reason: 'escape' });
      else return;
      event.preventDefault();
    };
    const press = (event: MouseEvent): void => {
      const now = latest.current;
      // The pressed control can be out of the page now.
      inPanel.current = place.current !== null && event.composedPath().includes(place.current);
      // The press that opened the sidebar also comes here.
      if (!now.sideOver || event.timeStamp < from || !(event.target instanceof Element)) return;
      if (root.current?.contains(event.target) && !bar.current?.contains(event.target))
        now.changeSide(false, 'outside');
    };
    const ends = [
      onPage('keydown', first, 'first'),
      onPage('keydown', last, 'end'),
      onPage('click', press, 'end'),
    ];
    return () => {
      for (const end of ends) end();
    };
  }, [open, sideOver]);

  const inner = useMemo(
    () => ({ id: `${id}side`, open: sideOpen, toggle: () => latest.current.changeSide(!sideOpen, 'press') }),
    [id, sideOpen],
  );
  const alone = Boolean(sidebar) && (sideAt === 'modal' || (!sideOpen && !railWidth));
  const [positions] = useState(() => new Map<string, number>());

  const outerRail = useContext(RailContext);
  const outerPanel = useContext(PanelContext);
  const beside = panelAt === 'beside';
  // The CSS has the same limits. The number of the window is sufficient, so nothing is measured.
  const hasRoom = useSyncExternalStore(
    onResize,
    () => {
      const room = innerWidth - sidebars;
      return (panelSize ?? room * 0.52) < room - 380;
    },
    () => true,
  );
  const ownPanel = useMemo(
    () => ({ stand: beside ? ('beside' as const) : ('sheet' as const), room: beside && hasRoom }),
    [beside, hasRoom],
  );
  // These belong to the nearest workspace that has the part.
  const panelState = panel ? ownPanel : (outerPanel ?? ownPanel);
  // A page has only one `main`.
  const Content = outer ? 'div' : 'main';

  return (
    <PanelContext.Provider value={panelState}>
      <div
        {...rest}
        ref={joined}
        className={cx('nd-workspace', className)}
        data-started={started || undefined}
        data-inside={outer ? true : undefined}
        onFocus={(event) => {
          rest.onFocus?.(event);
          inPanel.current = place.current?.contains(event.target) === true;
        }}
      >
        {sidebar ? (
          <RailContext.Provider value={inner}>
            <div
              ref={side}
              className="nd-workspace-side nd"
              data-place={sideAt}
              data-open={sideOpen || undefined}
              data-rail={railWidth > 0 || undefined}
              data-folds={folds || undefined}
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
                aria-hidden={sideOpen ? undefined : true}
                data-nd-closed={sideOpen ? undefined : ''}
              >
                <div className="nd-workspace-scroll nd">
                  {sidebar.content}
                  {sidebar.more ? <ScrollMore text={sidebar.more} /> : null}
                </div>
                {sideOpen && !sideOver ? (
                  <ResizeLine
                    label={sidebar.label}
                    controls={inner.id}
                    edge="end"
                    mode={mode}
                    initial={{ size: normalSide, min: 240, max: 560 }}
                    read={() => range(bar.current, 'width', 240, Math.min(560, innerWidth - taken - 480))}
                    watch={() => [root.current, bar.current]}
                    show={showSide}
                    commit={(size) => sizeSide(Math.round(size))}
                    reset={() => sizeSide()}
                  />
                ) : null}
              </section>
            </div>
          </RailContext.Provider>
        ) : null}
        <div ref={area} className="nd-workspace-area nd">
          <div ref={column} className="nd-workspace-column nd">
            <RailContext.Provider value={sidebar ? (alone ? inner : null) : outerRail}>
              <WorkspaceContext.Provider value={around}>
                {/* The focus can go here from a "Skip to the content" button, or from a window that closes. */}
                <div className="nd-workspace-frame nd">
                  <Content ref={main} className="nd-workspace-main nd" tabIndex={outer ? undefined : -1}>
                    {children}
                  </Content>
                </div>
              </WorkspaceContext.Provider>
            </RailContext.Provider>
            {bottom ? (
              <section
                ref={below}
                id={`${id}bottom`}
                className="nd-workspace-bottom nd"
                aria-label={bottom.label}
                hidden={bottom.open === false}
              >
                <ResizeLine
                  label={bottom.label}
                  controls={`${id}bottom`}
                  edge="top"
                  mode={mode}
                  initial={{ size: 120, min: 120, max: 120 }}
                  read={() =>
                    range(below.current, 'height', 120, roomIn(column.current) - leastOf(main.current))
                  }
                  watch={() => [column.current, below.current]}
                  show={showBottom}
                  commit={(size) => setBottomSize(Math.round(size))}
                  reset={() => setBottomSize(undefined)}
                />
                <div className="nd-workspace-scroll nd">
                  {bottom.content}
                  {bottom.more ? <ScrollMore text={bottom.more} /> : null}
                </div>
              </section>
            ) : null}
          </div>
          {panel ? (
            <div
              ref={place}
              className="nd-workspace-place nd"
              hidden={!open}
              data-place={panelAt}
              data-open={open || undefined}
              data-wide={panel.wide || undefined}
              data-expanded={panel.expanded ? true : undefined}
              data-cover={covering || undefined}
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
                  <ResizeLine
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
                {panel.header === false ? null : (
                  <div ref={head} className="nd-edge nd-workspace-head nd">
                    {panel.header ?? (
                      <div className="nd-workspace-title nd">
                        <span className="nd-workspace-name nd">{panel.label}</span>
                        <CloseButton onClick={() => panel.onOpenChange(false, { reason: 'press' })} />
                      </div>
                    )}
                  </div>
                )}
                <PanelBody
                  id={panel.id}
                  tab={panel.tab}
                  shown={open}
                  positions={positions}
                  head={panel.header === false ? undefined : head}
                >
                  {panel.content}
                  {panel.more ? <ScrollMore text={panel.more} /> : null}
                </PanelBody>
              </aside>
            </div>
          ) : null}
        </div>
      </div>
    </PanelContext.Provider>
  );
});

/** True if the panel of a workspace in the content is open. It is above this one, so a key is for it. */
function innerPanelIsOpen(root: Element, own: Element | null): boolean {
  return [...root.querySelectorAll('.nd-workspace-place[data-open]')].some(
    (place) =>
      place !== own &&
      !own?.contains(document.activeElement) &&
      !isOff(place) &&
      place.getClientRects().length > 0,
  );
}

/** Without a dock, the content keeps this height above the panel at the bottom. */
const leastMain = 160;
/** Some lines of a conversation above its dock */
const leastLines = 120;

/** How high the content must stay. The dock of a conversation, with the field for a message, must be complete. */
function leastOf(main: HTMLElement | null): number {
  const dock = main?.querySelector<HTMLElement>('[data-nd-dock]');
  const talk = dock?.parentElement;
  if (!main || !dock || !talk) return leastMain;
  // For example a head above the conversation
  const beside = Math.max(0, main.clientHeight - talk.clientHeight);
  return Math.max(leastMain, Math.round(beside + dock.offsetHeight + leastLines));
}

/** The dock can come, go and grow, for example with the lines of a draft. */
function useLeastMain(main: RefObject<HTMLElement | null>, active: boolean): void {
  useEffect(() => {
    const node = main.current;
    const column = node?.closest<HTMLElement>('.nd-workspace-column');
    if (!active || !node || !column) return undefined;
    let frame = 0;
    let dock: Element | null = null;
    // Not in the message itself: with a new height of the panel, the browser would report an error of the page.
    const plan = (): void => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() =>
        column.style.setProperty('--nd-main-least', `${String(leastOf(node))}px`),
      );
    };
    const sizes = new ResizeObserver(plan);
    const find = (): void => {
      if (dock && node.contains(dock)) return;
      const next = node.querySelector('[data-nd-dock]');
      if (next === dock) return;
      if (dock) sizes.unobserve(dock);
      dock = next;
      if (dock) sizes.observe(dock);
      plan();
    };
    const changes = new MutationObserver(find);
    changes.observe(node, { childList: true, subtree: true });
    find();
    return () => {
      cancelAnimationFrame(frame);
      changes.disconnect();
      sizes.disconnect();
      column.style.removeProperty('--nd-main-least');
    };
  }, [main, active]);
}

/** The height without the padding. */
function roomIn(element: HTMLElement | null): number {
  if (!element) return 0;
  const { paddingTop, paddingBottom } = getComputedStyle(element);
  return element.clientHeight - Number.parseFloat(paddingTop) - Number.parseFloat(paddingBottom);
}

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
  /** The line above it, which gets a soft edge while content is behind it. */
  head: RefObject<HTMLElement | null> | undefined;
  children: ReactNode;
}

/** The part of the panel that scrolls. */
function PanelBody({ id, tab, shown, positions, head, children }: PanelBodyProps): ReactElement {
  const element = useRef<HTMLDivElement>(null);
  /** The content can come later than the panel. Then this place waits for it. */
  const wanted = useRef<number>(undefined);
  /** Something scrolled it. */
  const moved = useRef(false);
  const none = useRef<HTMLElement>(null);
  useEdge(head ?? none, { side: 'top', of: element, on: Boolean(head) });

  useLayoutEffect(() => {
    const node = element.current;
    if (!node || !shown) return undefined;
    const go = (): void => {
      if (wanted.current === undefined) return;
      // A new panel is at its start. The browser would do its layout only to say so.
      if (wanted.current === 0 && !moved.current) {
        wanted.current = undefined;
        return;
      }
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
    return () => {
      sizes.disconnect();
      parts.disconnect();
    };
  }, [id, shown, positions]);

  /** The person moves the content, so nothing puts it at its old place any more. */
  const user = (): void => {
    wanted.current = undefined;
  };
  return (
    <div className="nd-workspace-frame nd">
      {/* oxlint-disable-next-line jsx-a11y/no-static-element-interactions -- it only looks at what the person does */}
      <div
        ref={element}
        onWheel={user}
        onPointerDown={user}
        onKeyDown={user}
        id={id}
        role={tab ? 'tabpanel' : undefined}
        aria-labelledby={tab}
        className="nd-workspace-scroll nd"
        onScroll={(event) => {
          if (event.target === event.currentTarget) moved.current = true;
          // An event of an inner part, or of a panel that is out of view
          if (event.target !== event.currentTarget || !shown || wanted.current !== undefined) return;
          positions.set(id, event.currentTarget.scrollTop);
        }}
      >
        {children}
      </div>
    </div>
  );
}
