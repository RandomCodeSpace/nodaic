import { useMemo, useRef, useState, type RefObject } from 'react';
import { escape, goOn, markPress, openLayer, type OpenLayer } from './layers.ts';
import type { Handlers } from './join-handlers.ts';
import { comesBefore } from './kept.tsx';
import { ownKeys, type FinalFocusTarget, type Leave } from './popup.ts';
import { portalAttribute } from './portal-context.ts';
import { nothingHasFocus } from './tab-stops.ts';
import { useLayoutEffect } from './use-layout-effect.ts';
import { useHidden } from './use-hidden.ts';

interface Layer {
  popup: RefObject<HTMLElement | null>;
  modal: boolean;
  /** Closes it, or asks before that. The result is false if the application refuses it. */
  leave: Leave;
  /** What gets the focus at the start. `null` is the popup itself. `false` moves nothing, but a window then takes it itself. */
  first: (popup: HTMLElement) => HTMLElement | null | false;
  finalFocus: FinalFocusTarget | undefined;
  control?: () => Element | null;
  closesOnControl?: boolean;
  /** False for a window that stays in the page and is closed. */
  isOpen?: () => boolean;
  /** `startsNow` of this opening, for a window that stays in the page. */
  from?: readonly Element[];
}

const isOpen = (layer: Layer): boolean => layer.isOpen?.() ?? true;

/** Where the focus was before each open layer. If this place goes away with its own layer, the one before it is next. */
const starts = new WeakMap<Element, readonly Element[]>();

/** What has the focus, before a layer opens. */
export function startsNow(): readonly Element[] {
  const element = typeof document === 'undefined' ? null : document.activeElement;
  if (!element || element === document.body) return [];
  const around = element.closest('[data-nd-popup]');
  return [element, ...((around && starts.get(around)) ?? [])];
}

/**
 * Makes an element a layer for as long as it is in the page: the newest layer gets Escape, the focus goes into it and back,
 * and the page waits for a window. The result has the handlers of the popup. React also calls them for the parts that are at a
 * different place of the page.
 */
export function useLayer(given: Layer): Handlers {
  const latest = useRef(given);
  useLayoutEffect(() => {
    latest.current = given;
  });
  // Before React adds the popup. A field with `autoFocus` takes the focus in the same moment.
  const [first] = useState(startsNow);
  /** What took the focus itself at the first opening. */
  const auto = useRef<Element | null>(null);
  const own = useRef<OpenLayer | null>(null);
  /** The focus is in the layer. A popover that the pointer opened never had it. */
  const has = useRef(false);
  /** Why it closes. After a press at a different place, the focus stays there. */
  const why = useRef('');
  const { isGone, isBack } = useHidden(() => {
    if (!isOpen(latest.current)) return;
    const { current: last } = why;
    why.current = 'hidden';
    if (!latest.current.leave('hidden')) why.current = last;
  });
  useLayoutEffect(() => {
    const popup = latest.current.popup.current;
    const place = popup?.closest<HTMLElement>(`[${portalAttribute}]`);
    if (!popup || !place) return undefined;
    // The person was at a different place, and the application or words that are not saved keep it open.
    const wasHidden = !latest.current.modal && isBack();
    const open = (): (() => void) => {
      const { modal, closesOnControl = false, from = first } = latest.current;
      const layer: OpenLayer = {
        place,
        popup,
        modal,
        closesOnControl,
        control: () => latest.current.control?.() ?? null,
        leave: (reason) => {
          why.current = reason;
          return latest.current.leave(reason);
        },
      };
      own.current = layer;
      why.current = '';
      starts.set(popup, from);
      const close = openLayer(layer);
      const isIn = (): boolean => place.contains(document.activeElement);
      if (isIn()) auto.current ??= document.activeElement;
      else if (!wasHidden && auto.current instanceof HTMLElement && popup.contains(auto.current))
        auto.current.focus({ preventScroll: true });
      const start = (): void => {
        if (isIn()) return;
        const target = latest.current.first(popup);
        if (target === false) {
          // The control that had the focus waits with the page and cannot keep it.
          if (modal) popup.focus({ preventScroll: true });
          return;
        }
        (target ?? popup).focus({ preventScroll: !target || target === popup });
        if (!isIn()) popup.focus({ preventScroll: true });
      };
      if (!wasHidden) start();
      // If the button of the mouse is still down, the browser moves the focus to the pressed part after this.
      const again = setTimeout(() => {
        if (!wasHidden && (nothingHasFocus() || isPressed(layer))) start();
      });
      // The control with the focus can go away. Then the keys must stay in the window.
      const changes = new MutationObserver(() => {
        if (nothingHasFocus() && (modal || has.current)) popup.focus({ preventScroll: true });
      });
      changes.observe(popup, { childList: true, subtree: true });
      return () => {
        own.current = null;
        clearTimeout(again);
        changes.disconnect();
        close();
        const { finalFocus } = latest.current;
        const { current: reason } = why;
        queueMicrotask(() => {
          // React can run an effect two times, and then the layer is still there.
          if (own.current) return;
          // It is hidden together with a part around it. What comes in its place has the focus.
          if (!isGone() && isOpen(latest.current)) return;
          // The hidden content of a window that stays in the page cannot keep the focus.
          const { activeElement: active } = document;
          if (active instanceof HTMLElement && place.contains(active)) active.blur();
          // What comes in the place of the page has the focus.
          if (finalFocus === false || reason === 'hidden') return;
          // The person or the application went to a different place, and the focus stays there.
          const isLost = nothingHasFocus();
          if (!isLost && (finalFocus === undefined || reason === 'outside' || reason === 'focus')) return;
          const wished = typeof finalFocus === 'function' ? finalFocus() : finalFocus?.current;
          if (!isLost && !wished) return;
          const control = latest.current.control?.();
          for (const target of [wished, control, ...from])
            if (target instanceof HTMLElement || target instanceof SVGElement) {
              target.focus({
                preventScroll: true,
                ...(reason === 'escape' ? { focusVisible: true } : undefined),
              });
              if (document.activeElement === target) return;
            }
        });
      };
    };
    if (!comesBefore(place)) return open();
    // It is open in a window that opens again, and the window is first.
    let end: (() => void) | undefined;
    let gone = false;
    queueMicrotask(() => {
      if (!gone) end = open();
    });
    return () => {
      gone = true;
      end?.();
    };
  }, [first, isGone, isBack]);
  return useMemo<Handlers>(
    () => ({
      onKeyDown: (event) => {
        if (!escape(event.nativeEvent) && own.current) goOn(own.current, event.nativeEvent);
        ownKeys()(event);
      },
      onFocus: () => {
        has.current = true;
      },
      onBlur: ({ relatedTarget, target }) => {
        const layer = own.current;
        if (!layer || !layer.popup.contains(target)) return;
        const isNowhere = relatedTarget === null;
        if (!isNowhere && (layer.modal || layer.place.contains(relatedTarget))) return;
        has.current = false;
        // After the event, the focus is at its new place, and a part of the layer said if it is there.
        setTimeout(() => {
          if (own.current !== layer || has.current) return;
          if (nothingHasFocus()) {
            // A press beside a popover takes the focus away, but not from a window.
            if (isNowhere && document.hasFocus() && (layer.modal || !target.isConnected))
              layer.popup.focus({ preventScroll: true });
          } else if (!isNowhere && !layer.modal && !layer.control()?.contains(relatedTarget))
            layer.leave('focus');
        });
      },
      onPointerDown: () => {
        if (own.current) markPress(own.current);
      },
    }),
    [],
  );
}

function isPressed(layer: OpenLayer): boolean {
  return !layer.modal && document.activeElement !== null && document.activeElement === layer.control();
}
