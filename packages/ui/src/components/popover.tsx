'use client';

import { useId, useRef, type ForwardedRef, type ReactElement, type ReactNode } from 'react';
import { elementOf, type PopupAnchor } from './anchor.ts';
import type { Anchored, Name, OpenablePopup, Title } from './closed-types.ts';
import { cx } from './cx.ts';
import { useDirectionOf } from './direction.ts';
import { Floating } from './floating.tsx';
import { hoverAttribute, useHover } from './hover-control.ts';
import { joinHandlers } from './join-handlers.ts';
import { Trigger } from './layer-place.tsx';
import type { NativeProps } from './native-props.ts';
import { oneOf } from './one-of.ts';
import {
  focusOf,
  useClosed,
  usePopup,
  type Closing,
  type FinalFocus,
  type FocusTarget,
  type InitialFocus,
  type Leave,
} from './popup.ts';
import { ScrollBody } from './scroll-body.tsx';
import { ScrollMore, type MoreBelow } from './scroll-more.tsx';
import { controlOf, useOpenControl } from './open-control.ts';
import { controlsIn } from './tab-stops.ts';
import { useUnsaved, type Unsaved, type UnsavedText } from './unsaved.tsx';
import { useJoinedRef } from './use-joined-ref.ts';
import { useLayoutEffect } from './use-layout-effect.ts';
import { textOf, titleOf, WindowHead, WindowText, WindowTitle } from './window-head.tsx';
import { withRef } from './with-ref.ts';

interface PopoverBase extends Omit<NativeProps<'div'>, 'title' | 'aria-label'>, UnsavedText {
  /** One or two sentences below the title. */
  description?: ReactNode;
  /** Says "More below" at the lower edge while something is there, or your words. A press goes on by one view. */
  more?: MoreBelow;
  /** Where it opens. It goes to a different side if there is no room. */
  side?: 'top' | 'bottom' | 'left' | 'right';
  align?: 'start' | 'center' | 'end';
}

type PopoverName<Heading extends ReactNode, Label extends string> =
  | { title?: never; hideTitle?: never; info?: never; aside?: never; 'aria-label': Name<Label> }
  | {
      /** The name of the popover, at its top. Without a title, `aria-label` is necessary. */
      title: Title<Heading>;
      /** What the title means, in the tip of a small "i" after it. */
      info?: ReactNode;
      /** Something small at the end of the head, for example a count. Without room beside the title, it is below it. */
      aside?: ReactNode;
      /** Keeps the title for a screen reader only. */
      hideTitle?: boolean;
      'aria-label'?: never;
    };

/** Only a popover with a button can open with the pointer. */
type Hovers =
  | {
      /** Opens also while the pointer is on the button. A press keeps it open. A finger opens it with a press. */
      openOnHover: boolean;
      /** The time in milliseconds before it opens. */
      openDelay?: number;
      /** The time in milliseconds before it closes, so that the pointer can go to the popover. */
      closeDelay?: number;
    }
  | NoHover;

interface NoHover {
  openOnHover?: never;
  openDelay?: never;
  closeDelay?: never;
}

export type PopoverProps<Heading extends ReactNode = ReactNode, Label extends string = string> = PopoverBase &
  PopoverName<Heading, Label> &
  Closing &
  InitialFocus &
  FinalFocus &
  (
    | (Anchored<PopupAnchor> & NoHover)
    | (OpenablePopup & {
        /** The button that opens it. */
        trigger: ReactElement;
        /**
         * With a `trigger`, the popover still stands outside of this element, at its edges. Use it for a button in a field, so
         * that the popover never covers the words in the field.
         */
        anchor?: PopupAnchor | null;
      } & Hovers)
  );

/** A small panel beside a button or a different place, for details or a few controls. The page stays in use. */
export const Popover = withRef(function Popover<Heading extends ReactNode, Label extends string>(
  {
    trigger,
    anchor,
    title,
    info,
    aside,
    hideTitle = false,
    description,
    more,
    side = 'bottom',
    align = 'start',
    openOnHover = false,
    openDelay = 300,
    closeDelay = 300,
    open,
    defaultOpen,
    onOpenChange,
    onClosed,
    initialFocus,
    finalFocus,
    unsaved,
    className,
    children,
    ...rest
  }: PopoverProps<Heading, Label>,
  ref: ForwardedRef<HTMLDivElement>,
): ReactElement {
  const id = useId();
  const [direction, read] = useDirectionOf();
  const popup = useRef<HTMLDivElement>(null);
  const joined = useJoinedRef(popup, ref);
  const button = useRef<HTMLElement>(null);
  const keeps = useRef<Unsaved['keeps']>(() => false);
  const close = useRef<Leave>(() => false);
  const state = usePopup({ open, defaultOpen, onOpenChange }, (reason) => keeps.current(reason));
  const { shown, light, change, leave } = state;
  useClosed(shown, onClosed);
  const { handlers, line, keeps: next } = useUnsaved(popup, shown, unsaved, close);
  useLayoutEffect(() => {
    keeps.current = next;
    close.current = (reason) => change(false, reason);
  });
  const hoverName = useId();
  useHover(hoverName, openOnHover, { openDelay, closeDelay, shown, light, change, popup });
  // Before the popover is in the page
  useLayoutEffect(() => {
    if (shown) read(trigger ? button.current : elementOf(anchor));
  }, [shown, trigger, anchor, read]);
  useOpenControl(shown, trigger ? null : anchor);
  const byTouch = useRef(false);
  const start = focusOf(initialFocus);
  const press = (touch: boolean): void => {
    byTouch.current = touch;
    if (!shown) {
      // Now, so that the popover needs no second drawing.
      read(button.current);
      change(true, 'press');
    } else if (light) {
      // The pointer opened it, and this press keeps it open. From now on, it is as after a press.
      state.keep();
      if (popup.current) goInto(popup.current, start);
    } else leave('press');
  };
  return (
    <>
      {trigger ? (
        <Trigger
          popup={id}
          shown={shown}
          onPress={press}
          target={button}
          {...(openOnHover ? { [hoverAttribute]: hoverName } : undefined)}
        >
          {trigger}
        </Trigger>
      ) : null}
      {shown ? (
        <Floating
          aria-labelledby={title ? titleOf(id) : undefined}
          aria-describedby={description ? textOf(id) : undefined}
          {...joinHandlers(rest, {
            ...handlers,
            onFocus: (event) => {
              handlers.onFocus?.(event);
              state.keep();
              keepSelected(anchor, event.target);
            },
            onPointerDown: () => state.keep(),
          })}
          ref={joined}
          id={id}
          kind="popover"
          state={state}
          anchor={trigger ? (anchor ?? button) : anchor}
          control={() => (trigger ? button.current : controlOf(anchor))}
          closesOnControl={!trigger}
          wish={{
            side: oneOf(side, ['top', 'bottom', 'left', 'right'], 'bottom'),
            align: oneOf(align, ['start', 'center', 'end'], 'start'),
            gap: 6,
          }}
          around="nd-positioner nd-popover-place"
          direction={direction}
          first={(element) =>
            light || start === false ? false : (start?.current ?? (byTouch.current ? null : firstIn(element)))
          }
          // What the pointer opened never had the focus.
          finalFocus={light ? false : finalFocus}
          className={cx('nd-popup nd-popover', className)}
        >
          <WindowHead
            title={
              title ? (
                <WindowTitle
                  of={id}
                  info={hideTitle ? undefined : info}
                  className={hideTitle ? 'nd-hidden nd' : 'nd-popover-title nd'}
                >
                  {title}
                </WindowTitle>
              ) : null
            }
            aside={aside}
          />
          {description ? (
            <WindowText of={id} className="nd-popover-description nd">
              {description}
            </WindowText>
          ) : null}
          {children ? (
            <ScrollBody className="nd-popover-body nd" more={more ? <ScrollMore text={more} /> : undefined}>
              {children}
            </ScrollBody>
          ) : null}
          {line}
        </Floating>
      ) : null}
    </>
  );
});

function firstIn(popup: HTMLElement): HTMLElement | null {
  return controlsIn(popup)[0] ?? null;
}

/** Moves the focus into a popover that is open already. */
function goInto(popup: HTMLElement, target: FocusTarget | undefined): void {
  if (target === false) return;
  const first = target?.current ?? firstIn(popup) ?? popup;
  first.focus({ preventScroll: true });
}

const typing = "input:not([type='checkbox'], [type='radio']), textarea, [contenteditable]";

/** Safari removes the selected text when a control gets the focus. In a field, the selection is for the field. */
function keepSelected(anchor: PopupAnchor | null | undefined, control: Element): void {
  const selection = getSelection();
  if (!(anchor instanceof Range) || anchor.collapsed || !selection?.isCollapsed || control.matches(typing))
    return;
  selection.removeAllRanges();
  selection.addRange(anchor);
}
