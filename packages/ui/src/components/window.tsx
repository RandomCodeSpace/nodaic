'use client';

import {
  createContext,
  useContext,
  useId,
  useMemo,
  useRef,
  useState,
  type ForwardedRef,
  type ReactElement,
  type RefObject,
} from 'react';
import type { PopupAnchor } from './anchor.ts';
import { cx } from './cx.ts';
import { useDirectionOf } from './direction.ts';
import type { firstFocus } from './first-focus.ts';
import { joinHandlers } from './join-handlers.ts';
import { canKeep, Kept, useKeptPlace } from './kept.tsx';
import { LayerPlace, Trigger } from './layer-place.tsx';
import type { NativeProps } from './native-props.ts';
import { controlOf } from './open-control.ts';
import {
  finalOf,
  focusOf,
  useClosed,
  usePopup,
  type FinalFocus,
  type InitialFocus,
  type OpenReason,
  type Part,
  type Popup,
  type PopupKind,
} from './popup.ts';
import { tabStops } from './tab-stops.ts';
import { useScrollMark } from './use-scroll-mark.ts';
import { useJoinedRef } from './use-joined-ref.ts';
import { startsNow, useLayer } from './use-layer.ts';
import { useLayoutEffect } from './use-layout-effect.ts';
import { standOnKeyboard } from './keyboard.ts';
import type { followPull } from './window-place.ts';
import { textOf, titleOf } from './window-head.tsx';
import { withRef } from './with-ref.ts';

export interface WindowState extends Popup {
  id: string;
  direction: 'ltr' | 'rtl' | undefined;
  read: (element: Element | null | undefined) => void;
}

/** The state of a window. `keeps` can keep it open if a person leaves it. */
export function useWindow(part: Part, keeps?: (reason: OpenReason) => boolean): WindowState {
  const [direction, read] = useDirectionOf();
  const popup = usePopup(part, keeps);
  useClosed(popup.shown, part.onClosed);
  return { ...popup, id: useId(), direction, read };
}

/** The window around a part. */
export const WindowContext = createContext<Pick<Popup, 'change' | 'leave'> | null>(null);

/** Closes the window around a part. The mark at its corner asks before typed text is lost, a button of the application does not. */
export function useCloseWindow(asks: boolean): () => void {
  const window = useContext(WindowContext);
  return () => {
    if (asks) window?.leave('close-button');
    else window?.change(false, 'close-button');
  };
}

/** Puts a window beside its anchor and follows it. The result ends this. */
export type Stand = (popup: HTMLElement, anchor: PopupAnchor) => () => void;

interface PanelProps extends Omit<NativeProps<'div'>, 'title'>, InitialFocus, FinalFocus {
  kind: PopupKind;
  state: WindowState;
  /** It has a `WindowTitle`. */
  titled?: boolean;
  /** It has a `WindowText`. */
  described?: boolean;
  /** What a window beside a control stands at. */
  anchor?: PopupAnchor | null | undefined;
  /** Only the windows with an anchor load it. */
  stand?: Stand;
  /** `firstFocus`, for a window with content of the application. The others have a field or a button for the first focus. */
  first?: typeof firstFocus;
  /** `followPull`. On a phone, a pull down closes the window. */
  pull?: typeof followPull;
  /** The content stays in the page while the window is closed, if React can do it: `kept.tsx`. */
  keepMounted?: boolean | undefined;
}

/** How dark the page behind a window is. `strong` is for a picture or a drawing, so that a bright page does not take the eye. */
export type Shade = 'normal' | 'strong';

interface WindowProps extends PanelProps {
  trigger?: ReactElement | undefined;
  shade?: Shade | undefined;
}

/** All windows above the page: a dialog, a question, a drawer, a reader and a search. */
export const Window = withRef(function Window(
  { trigger, state, shade, kind, keepMounted = false, ...panel }: WindowProps,
  ref: ForwardedRef<HTMLDivElement>,
): ReactElement {
  useScrollMark();
  const button = useRef<HTMLElement>(null);
  const byTouch = useRef(false);
  const joined = useJoinedRef(state.read, button);
  const openRef = useRef(state.shown);
  useLayoutEffect(() => {
    openRef.current = state.shown;
  });
  const keeps = keepMounted && canKeep;
  const [start, setStart] = useState<{ shown: boolean; from: readonly Element[] }>({
    shown: false,
    from: [],
  });
  if (state.shown !== start.shown) setStart({ shown: state.shown, from: state.shown ? startsNow() : [] });
  return (
    <>
      {trigger ? (
        <Trigger
          popup={state.id}
          shown={state.shown}
          target={joined}
          onPress={(touch) => {
            byTouch.current = touch;
            state.read(button.current);
            state.change(true, 'press');
          }}
        >
          {trigger}
        </Trigger>
      ) : null}
      <Kept open={state.shown} keeps={keeps}>
        <LayerPlace onOutside={() => void state.leave('outside')}>
          {/* The newest window is the last one in the page, so its shade is above each window below it. See `shades.ts`. */}
          <div
            className="nd-backdrop nd"
            role="presentation"
            data-picture={shade === 'strong' || kind === 'lightbox' ? '' : undefined}
          />
          <Panel
            {...panel}
            keepMounted={keeps}
            kind={kind}
            state={state}
            button={button}
            byTouch={byTouch}
            openRef={openRef}
            from={start.from}
            ref={ref}
          />
        </LayerPlace>
      </Kept>
    </>
  );
});

interface OpenPanelProps extends PanelProps {
  button: RefObject<HTMLElement | null>;
  byTouch: RefObject<boolean>;
  /** React does not draw a closed window that stays, so this is a ref. */
  openRef: RefObject<boolean>;
  /** What had the focus before this opening. */
  from: readonly Element[];
}

/** Its effects run only while the window is open, so a closed window follows nothing. */
const Panel = withRef(function Panel(
  {
    kind,
    state,
    titled = false,
    described = false,
    anchor,
    stand,
    first,
    pull,
    initialFocus,
    finalFocus,
    button,
    byTouch,
    openRef,
    from,
    keepMounted = false,
    className,
    children,
    ...rest
  }: OpenPanelProps,
  ref: ForwardedRef<HTMLDivElement>,
): ReactElement {
  const popup = useRef<HTMLDivElement>(null);
  const joined = useJoinedRef(popup, ref);
  const latest = useRef(state);
  useLayoutEffect(() => {
    latest.current = state;
  });
  useKeptPlace(popup, kind, keepMounted);
  useLayoutEffect(() => (popup.current ? standOnKeyboard(popup.current) : undefined), []);
  useLayoutEffect(
    () => (pull && popup.current ? pull(popup.current, () => void latest.current.leave('pull')) : undefined),
    [pull],
  );
  useLayoutEffect(
    () => (anchor && stand && popup.current ? stand(popup.current, anchor) : undefined),
    [anchor, stand],
  );
  const start = focusOf(initialFocus);
  const layer = useLayer({
    popup,
    modal: true,
    from,
    leave: state.leave,
    isOpen: () => openRef.current,
    first: (element) =>
      start === false
        ? false
        : (start?.current ??
          (first ? first(element, byTouch.current) : (tabStops(element, () => true)[0] ?? null))),
    finalFocus: finalOf(finalFocus),
    control: () => button.current ?? controlOf(anchor),
  });
  const close = useMemo(
    () => ({
      change: (open: boolean, reason: OpenReason) => latest.current.change(open, reason),
      leave: (reason: OpenReason) => latest.current.leave(reason),
    }),
    [],
  );
  return (
    <WindowContext.Provider value={close}>
      <div
        // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- a `dialog` of the browser is above the messages, and they would wait
        role="dialog"
        tabIndex={-1}
        id={state.id}
        aria-labelledby={titled ? titleOf(state.id) : undefined}
        aria-describedby={described ? textOf(state.id) : undefined}
        dir={state.direction}
        {...joinHandlers(rest, layer)}
        ref={joined}
        data-nd-popup={kind}
        className={cx('nd-modal', className)}
      >
        {children}
      </div>
    </WindowContext.Provider>
  );
});
