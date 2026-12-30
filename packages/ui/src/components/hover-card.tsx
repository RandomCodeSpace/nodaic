'use client';

import {
  useEffect,
  useId,
  useRef,
  useState,
  type ForwardedRef,
  type ReactElement,
  type ReactNode,
} from 'react';
import { createPortal } from 'react-dom';
import type { OpenablePopup } from './closed-types.ts';
import { cx } from './cx.ts';
import { hoverAttribute, useHover } from './hover-control.ts';
import type { NativeProps } from './native-props.ts';
import { moveBeside, popupTarget, roomBeside } from './place-beside.ts';
import { usePopup, type Closing } from './popup.ts';
import { usePortalContainer } from './theme.tsx';
import { useJoinedRef } from './use-joined-ref.ts';
import { useLayoutEffect } from './use-layout-effect.ts';
import { withRef } from './with-ref.ts';

interface HoverCardBase extends NativeProps<'a'> {
  href: string;
  /** A visual preview. Include this information on the linked page too. */
  preview: ReactNode;
}

export type HoverCardProps = HoverCardBase & OpenablePopup & Closing;

const openDelay = 600;

/** A link that shows a preview of its page while the pointer or the focus is on it. */
export const HoverCard = withRef(function HoverCard(
  {
    preview,
    open,
    defaultOpen,
    onOpenChange,
    onClosed,
    className,
    onFocus,
    onBlur,
    children,
    ...rest
  }: HoverCardProps,
  ref: ForwardedRef<HTMLAnchorElement>,
): ReactElement {
  const id = useId();
  const link = useRef<HTMLAnchorElement>(null);
  const card = useRef<HTMLDivElement>(null);
  const joined = useJoinedRef(link, ref);
  const { shown, change } = usePopup({ open, defaultOpen, onOpenChange });
  useHover(id, true, { openDelay, closeDelay: 300, shown, light: true, change, popup: card });

  const waiting = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(waiting.current), []);
  const was = useRef(false);
  useEffect(() => {
    if (was.current && !shown) onClosed?.();
    was.current = shown;
  });
  return (
    <>
      <a
        {...rest}
        {...{ [hoverAttribute]: id }}
        ref={joined}
        className={cx('nd-hover-link', className)}
        onFocus={(event) => {
          onFocus?.(event);
          if (!event.currentTarget.matches(':focus-visible')) return;
          waiting.current = setTimeout(() => change(true, 'focus'), openDelay);
        }}
        onBlur={(event) => {
          onBlur?.(event);
          clearTimeout(waiting.current);
          if (shown) change(false, 'focus');
        }}
      >
        {children}
      </a>
      {shown ? (
        <Card link={link} card={card} close={(reason) => change(false, reason)}>
          {preview}
        </Card>
      ) : null}
    </>
  );
});

interface CardProps {
  link: { current: HTMLElement | null };
  card: { current: HTMLDivElement | null };
  close: (reason: 'escape' | 'outside') => boolean;
  children: ReactNode;
}

/** It is in the page only while the card is open, so a closed one listens to nothing. */
function Card({ link, card, close, children }: CardProps): ReactElement | null {
  const container = usePortalContainer();
  const box = useRef<HTMLDivElement>(null);
  // The card can be open before the page has the link.
  const [control, setControl] = useState<HTMLElement | null>(null);
  useLayoutEffect(() => setControl(link.current), [link]);

  const latest = useRef(close);
  useEffect(() => {
    latest.current = close;
  });
  useEffect(() => {
    const key = (event: KeyboardEvent): void => {
      if (event.key !== 'Escape' || event.defaultPrevented) return;
      // It is above everything, so nothing else gets this key.
      event.preventDefault();
      event.stopImmediatePropagation();
      latest.current('escape');
    };
    const press = ({ target }: Event): void => {
      if (target instanceof Node && !card.current?.contains(target) && !link.current?.contains(target))
        latest.current('outside');
    };
    window.addEventListener('keydown', key, true);
    window.addEventListener('pointerdown', press, true);
    return () => {
      window.removeEventListener('keydown', key, true);
      window.removeEventListener('pointerdown', press, true);
    };
  }, [card, link]);

  useLayoutEffect(() => {
    if (!control || !box.current) return undefined;
    const place = box.current;
    const { direction } = getComputedStyle(control);
    const update = (): void => {
      const from = control.getBoundingClientRect();
      moveBeside(
        place,
        from,
        roomBeside(from, 'bottom', place.offsetHeight).side,
        direction === 'rtl' ? 'right' : 'left',
      );
    };
    update();
    place.dir = direction;
    const size = new ResizeObserver(update);
    size.observe(place);
    window.addEventListener('scroll', update, { capture: true, passive: true });
    window.addEventListener('resize', update);
    return () => {
      size.disconnect();
      window.removeEventListener('scroll', update, { capture: true });
      window.removeEventListener('resize', update);
    };
  }, [control]);

  if (!control) return null;
  return createPortal(
    <div ref={box} className="nd-hover-position nd">
      <div ref={card} className="nd-hover-card nd" data-nd-popup="hover-card">
        {children}
      </div>
    </div>,
    popupTarget(control, container),
  );
}
