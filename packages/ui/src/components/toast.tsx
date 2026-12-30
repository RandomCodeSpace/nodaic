'use client';

import { Toast as BaseToast } from '@base-ui/react/toast';
import {
  useEffect,
  useRef,
  type ForwardedRef,
  type ReactElement,
  type ReactNode,
  type RefObject,
} from 'react';
import { createPortal } from 'react-dom';
import { Button, IconButton } from './button.tsx';
import { cx } from './cx.ts';
import { CloseIcon } from './icons.tsx';
import { Dot } from './dot.tsx';
import { usePortalPlace } from './theme.tsx';
import { tones, type Tone } from './tone.ts';
import { useJoinedRef } from './use-joined-ref.ts';
import { withRef } from './with-ref.ts';
import { useWords } from './words.tsx';
import type { NativeProps } from './native-props.ts';

export interface ToastOptions {
  title: ReactNode;
  description?: ReactNode;
  tone?: Tone;
  /** One button, for example "Undo". A press also closes the message. */
  action?: { label: string; onClick: () => void };
  /** The time in milliseconds. 0 keeps the message until the user closes it. */
  timeout?: number;
}

/** The time that a message has. While the messages wait, its present time is 0. */
interface Kept {
  timeout: number;
}

const manager = /* @__PURE__ */ BaseToast.createToastManager<Kept>();

/**
 * Shows a short message, from any code. A `Toaster` must be in the page. It gives a function that
 * closes the message.
 */
export function toast({ title, description, tone = 'neutral', action, timeout }: ToastOptions): () => void {
  // A message with a button needs more time.
  const time = timeout ?? (action ? 10_000 : 5000);
  const id: string = manager.add({
    title,
    description,
    type: tone,
    // A screen reader says a fault at once.
    priority: tone === 'danger' ? 'high' : 'low',
    timeout: time,
    data: { timeout: time },
    ...(action
      ? {
          actionProps: {
            children: action.label,
            onClick: () => {
              action.onClick();
              manager.close(id);
            },
          },
        }
      : {}),
  });
  return () => manager.close(id);
}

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

/** The place of the messages. Put one in the application, inside the `Theme` if there is one. */
export const Toaster = withRef(function Toaster(
  { place = 'corner', area, paused = false, className, ...rest }: ToasterProps,
  ref: ForwardedRef<HTMLDivElement>,
): ReactElement {
  const box = useRef<HTMLDivElement>(null);
  const joined = useJoinedRef(box, ref);
  useMiddleOf(area, box);
  const words = useWords();
  const top = place === 'top';
  const container = usePortalPlace();
  return (
    <BaseToast.Provider toastManager={manager}>
      {/* Not the portal of Base UI: React adds its complete set of listeners to each container, and this part is there from
          the start of the page. Base UI needs two containers. */}
      {container &&
        createPortal(
          // A modal dialog leaves an element with this attribute alone.
          <div data-base-ui-portal="">
            <BaseToast.Viewport
              aria-label={words.notifications}
              {...rest}
              ref={joined}
              className={cx('nd-toaster', className)}
              data-place={top ? 'top' : undefined}
            >
              <Messages closeLabel={words.close} top={top} paused={paused} />
            </BaseToast.Viewport>
          </div>,
          container,
        )}
    </BaseToast.Provider>
  );
});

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

interface MessagesProps {
  closeLabel: string;
  top: boolean;
  paused: boolean;
}

function Messages({ closeLabel, top, paused }: MessagesProps): ReactElement[] {
  const { toasts, update } = BaseToast.useToastManager<Kept>();
  useEffect(() => {
    for (const { id, timeout, data } of toasts) {
      const time = paused ? 0 : data?.timeout;
      // Its element does not change, so nothing moves and a screen reader says nothing.
      if (time !== undefined && time !== timeout) update(id, { timeout: time });
    }
  }, [paused, toasts, update]);
  return toasts.map((message) => (
    <BaseToast.Root
      key={message.id}
      toast={message}
      swipeDirection={top ? ['up', 'left', 'right'] : ['down', 'right']}
      className="nd-popup nd-toast nd"
      data-tone={message.type}
    >
      <Dot tone={tones.find((tone) => tone === message.type) ?? 'neutral'} />
      <div className="nd-toast-text nd">
        <BaseToast.Title className="nd-toast-title nd" />
        <BaseToast.Description className="nd-toast-description nd" />
        {message.actionProps ? (
          <BaseToast.Action render={<Button size="small" className="nd-toast-action nd" />} />
        ) : null}
      </div>
      <BaseToast.Close
        render={
          <IconButton label={closeLabel} tone="neutral">
            <CloseIcon />
          </IconButton>
        }
      />
    </BaseToast.Root>
  ));
}
