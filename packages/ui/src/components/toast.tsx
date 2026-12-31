'use client';

import {
  memo,
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useSyncExternalStore,
  type ForwardedRef,
  type KeyboardEvent,
  type PointerEvent,
  type ReactElement,
  type RefObject,
} from 'react';
import { createPortal } from 'react-dom';
import { Button, IconButton } from './button.tsx';
import { cx } from './cx.ts';
import { isRtl } from './direction.ts';
import { CloseIcon } from './icons.tsx';
import { Dot } from './dot.tsx';
import { onOwn, onPage } from './page-events.ts';
import { portalAttribute } from './portal-context.ts';
import { usePortalPlace } from './theme.tsx';
import { closeMessage, holdMessages, readMessages, watchMessages, type Message } from './toast-list.ts';
import { useJoinedRef } from './use-joined-ref.ts';
import { withRef } from './with-ref.ts';
import { useWords } from './words.tsx';
import type { NativeProps } from './native-props.ts';

export { toast, type ToastOptions } from './toast-list.ts';

/** The older ones wait until a newer one goes away. */
const most = 3;
/** A finger that moves a message this far, in pixels, closes it. */
const farEnough = 40;
/** Below it, the finger only pressed. */
const least = 8;

export interface ToasterProps extends Omit<NativeProps<'div'>, 'children'> {
  /**
   * `corner` is the lower corner at the end of the line. `top` is the middle of the upper edge, for a page with a field
   * or a button in that corner. To change the distance to the edge, give a class with a `margin-block`.
   */
  place?: 'corner' | 'top';
  /** With `top`, the messages stand in the middle of this part of the page, for example beside a list at the side. */
  area?: RefObject<HTMLElement | null>;
  /**
   * The messages wait, for example while a list lies over them on a phone. After it, each one has its full time again, also
   * one that came in the meantime.
   */
  paused?: boolean;
}

const none: readonly Message[] = [];

/** The place of the messages. Put one in the application, inside the `Theme` if there is one. */
export const Toaster = withRef(function Toaster(
  { place = 'corner', area, paused = false, className, ...rest }: ToasterProps,
  ref: ForwardedRef<HTMLDivElement>,
): ReactElement | null {
  const box = useRef<HTMLDivElement>(null);
  const joined = useJoinedRef(box, ref);
  useMiddleOf(area, box);
  const words = useWords();
  const container = usePortalPlace();
  const messages = useSyncExternalStore(watchMessages, readMessages, () => none);
  const hasMessages = messages.length > 0;
  const hold = useHolds(box, hasMessages);
  const goBack = useWayBack(box, hasMessages);
  useEffect(() => (paused ? holdMessages(true) : undefined), [paused]);
  if (!container) return null;

  const onKeyDown = (event: KeyboardEvent): void => {
    const stops = Array.from(box.current?.querySelectorAll('button') ?? []);
    const { activeElement: active } = document;
    const isEdge = event.shiftKey ? active === box.current || active === stops[0] : active === stops.at(-1);
    if (event.key === 'Tab' && isEdge && goBack()) event.preventDefault();
  };
  // React adds its complete set of listeners to each container of a portal, so this one is a place that has them already.
  return createPortal(
    // A modal dialog leaves an element with this attribute alone.
    <div
      {...{ [portalAttribute]: '' }}
      role="presentation"
      onPointerEnter={() => hold('pointer', true)}
      onPointerLeave={() => hold('pointer', false)}
      onFocus={({ target }) => hold('focus', target.matches(':focus-visible'))}
      onBlur={() => hold('focus', false)}
      onKeyDown={onKeyDown}
    >
      <div
        // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- the ref of the application is one of a `div`
        role="region"
        aria-label={words.notifications}
        aria-live="polite"
        aria-relevant="additions text"
        tabIndex={-1}
        {...rest}
        ref={joined}
        className={cx('nd-toaster', className)}
        data-place={place === 'top' ? 'top' : undefined}
      >
        {messages.slice(0, most).map((message) => (
          <Toast
            key={message.id}
            message={message}
            closeLabel={words.close}
            top={place === 'top'}
            onLeave={goBack}
          />
        ))}
      </div>
    </div>,
    container,
  );
});

type Reason = 'pointer' | 'focus' | 'window';

/** The messages stay while the person points at one, has the focus in one, or is in a different window. */
function useHolds(
  box: RefObject<HTMLElement | null>,
  hasMessages: boolean,
): (reason: Reason, on: boolean) => void {
  const ends = useRef(new Map<Reason, () => void>());
  const hold = useCallback((reason: Reason, on: boolean): void => {
    const { current: all } = ends;
    if (on === all.has(reason)) return;
    if (on) all.set(reason, holdMessages());
    else {
      all.get(reason)?.();
      all.delete(reason);
    }
  }, []);
  useEffect(() => {
    const listeners = [
      onOwn(window, 'blur', () => hold('window', true)),
      onOwn(window, 'focus', () => hold('window', false)),
    ];
    return () => {
      for (const end of listeners) end();
      for (const reason of ['pointer', 'focus', 'window'] as const) hold(reason, false);
    };
  }, [hold]);
  useEffect(() => {
    if (!hasMessages) return undefined;
    // If the message below the pointer goes away, the browser does not say that the pointer left it.
    const end = onPage('pointerover', ({ target }) => {
      if (!(target instanceof Node && box.current?.contains(target))) hold('pointer', false);
    });
    return () => {
      end();
      hold('pointer', false);
      hold('focus', false);
    };
  }, [box, hold, hasMessages]);
  return hold;
}

/** F6 leads into the messages and back. The result gives the focus back to where it was, and is false if it cannot. */
function useWayBack(box: RefObject<HTMLElement | null>, hasMessages: boolean): () => boolean {
  const before = useRef<Element | null>(null);
  const goBack = useCallback((): boolean => {
    const { current: element } = before;
    before.current = null;
    if (!(element instanceof HTMLElement && element.isConnected) || element === document.body) return false;
    element.focus({ preventScroll: true });
    return document.activeElement === element;
  }, []);
  useEffect(() => {
    if (!hasMessages) return undefined;
    const remember = (): void => {
      const { activeElement: active } = document;
      if (!box.current?.contains(active)) before.current = active;
    };
    const ends = [
      onPage('pointerdown', remember),
      // Before the elements, because a window keeps the keys that are pressed in it.
      onPage('keydown', (event) => {
        if (event.key !== 'F6') return;
        const { current: element } = box;
        const isIn = element?.contains(document.activeElement) === true;
        remember();
        // Without a way back, the browser goes to its own next part.
        if (isIn && !goBack()) return;
        event.preventDefault();
        if (!isIn) element?.focus({ preventScroll: true });
      }),
    ];
    return () => {
      for (const end of ends) end();
    };
  }, [box, goBack, hasMessages]);
  return goBack;
}

/** Follows the middle and the width of a part of the page. */
function useMiddleOf(
  area: RefObject<HTMLElement | null> | undefined,
  box: RefObject<HTMLElement | null>,
): void {
  useEffect(() => {
    const element = area?.current;
    if (!element) return undefined;
    const update = (): void => {
      const { left, width } = element.getBoundingClientRect();
      // A strict content policy blocks a style attribute, but not this.
      box.current?.style.setProperty('--nd-toaster-middle', `${String(left + width / 2)}px`);
      box.current?.style.setProperty('--nd-toaster-room', `${String(width)}px`);
    };
    const size = new ResizeObserver(update);
    size.observe(element);
    window.addEventListener('resize', update);
    return () => {
      size.disconnect();
      window.removeEventListener('resize', update);
    };
  }, [area, box]);
}

interface ToastProps {
  message: Message;
  closeLabel: string;
  top: boolean;
  /** The message goes away with the focus in it. */
  onLeave: () => void;
}

const Toast = memo(function Toast({ message, closeLabel, top, onLeave }: ToastProps): ReactElement {
  const { id, title, description, tone = 'neutral', action } = message;
  const name = useId();
  const root = useRef<HTMLDivElement>(null);
  const swipe = useSwipe(top, () => closeMessage(id));
  useLayoutEffect(() => {
    const { current: element } = root;
    return () => {
      const { activeElement } = document;
      // The element is still in the page. After it, the focus would be nowhere.
      if (!element?.contains(activeElement)) return;
      // With the keys, the person goes through all messages.
      const next = activeElement?.matches(':focus-visible')
        ? (element.nextElementSibling ?? element.previousElementSibling)
        : null;
      queueMicrotask(() => {
        const close = next?.isConnected ? [...next.querySelectorAll('button')].at(-1) : undefined;
        if (close) close.focus({ preventScroll: true });
        else onLeave();
      });
    };
  }, [onLeave]);
  return (
    // oxlint-disable-next-line jsx-a11y/no-noninteractive-element-interactions -- the button in it does the same
    <div
      ref={root}
      // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- it is no group of fields
      role="group"
      aria-labelledby={name}
      className="nd-popup nd-toast nd"
      data-tone={tone}
      onKeyDown={(event) => {
        if (event.key !== 'Escape') return;
        // Only this message closes, and no window below it.
        event.preventDefault();
        closeMessage(id);
      }}
      {...swipe}
    >
      <Dot tone={tone} />
      {/* A screen reader says a fault at once. */}
      <div className="nd-toast-text nd" role={tone === 'danger' ? 'alert' : undefined}>
        <div id={name} className="nd-toast-title nd">
          {title}
        </div>
        {description === undefined || description === null ? null : (
          <div className="nd-toast-description nd">{description}</div>
        )}
        {action && (
          <Button
            size="small"
            className="nd-toast-action nd"
            onClick={() => {
              action.onClick();
              closeMessage(id);
            }}
          >
            {action.label}
          </Button>
        )}
      </div>
      <IconButton label={closeLabel} tone="neutral" onClick={() => closeMessage(id)}>
        <CloseIcon />
      </IconButton>
    </div>
  );
});

type Swipe = Record<
  'onPointerDown' | 'onPointerMove' | 'onPointerUp' | 'onPointerCancel',
  (event: PointerEvent<HTMLElement>) => void
>;

/** A finger moves a message out of the page, to the nearest edge. A mouse selects its text. */
function useSwipe(top: boolean, onOut: () => void): Swipe {
  const from = useRef<{ x: number; y: number; axis?: 'x' | 'y' }>(null);
  /** How far it is on the way out, along its axis */
  const wayOf = ({ clientX, clientY, currentTarget }: PointerEvent<HTMLElement>): number => {
    const { current: start } = from;
    if (!start) return 0;
    const [x, y] = [clientX - start.x, clientY - start.y];
    if (!start.axis && Math.hypot(x, y) < least) return 0;
    start.axis ??= Math.abs(x) > Math.abs(y) ? 'x' : 'y';
    if (start.axis === 'y') return top ? Math.min(0, y) : Math.max(0, y);
    if (top) return x;
    return isRtl(currentTarget) ? Math.min(0, x) : Math.max(0, x);
  };
  const end = (event: PointerEvent<HTMLElement>, isOut: boolean): void => {
    from.current = null;
    if (isOut) onOut();
    else event.currentTarget.style.removeProperty('translate');
  };
  return {
    onPointerDown: ({ pointerType, target, clientX, clientY }) => {
      const isControl = target instanceof Element && target.closest('a, button, input, textarea');
      from.current = pointerType === 'mouse' || isControl ? null : { x: clientX, y: clientY };
    },
    onPointerMove: (event) => {
      if (!from.current) return;
      const way = wayOf(event);
      const { axis } = from.current;
      // A strict content policy blocks a style attribute, but not this.
      event.currentTarget.style.translate = axis === 'y' ? `0 ${String(way)}px` : `${String(way)}px`;
    },
    onPointerUp: (event) => {
      if (from.current) end(event, Math.abs(wayOf(event)) >= farEnough);
    },
    onPointerCancel: (event) => {
      if (from.current) end(event, false);
    },
  };
}
