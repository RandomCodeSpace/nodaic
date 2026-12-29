'use client';

import { Popover as BasePopover } from '@base-ui/react/popover';
import { useEffect, useMemo, useRef, type ForwardedRef, type ReactElement, type ReactNode } from 'react';
import { boxOf, elementOf, type PopupAnchor } from './anchor.ts';
import type { Anchored, Name, OpenablePopup, Title } from './closed-types.ts';
import { cx } from './cx.ts';
import { useDirectionOf } from './direction.ts';
import type { NativeProps } from './native-props.ts';
import { oneOf } from './one-of.ts';
import {
  finalOf,
  focusOf,
  openAs,
  ownKeys,
  usePopup,
  type BaseChange,
  type Closing,
  type FinalFocus,
  type InitialFocus,
  type OpenDetails,
} from './popup.ts';
import { ScrollBody } from './scroll-body.tsx';
import { usePortalContainer } from './theme.tsx';
import { withRef } from './with-ref.ts';

interface PopoverBase extends Omit<NativeProps<'div'>, 'title' | 'aria-label'> {
  /** One or two sentences below the title. */
  description?: ReactNode;
  /** Where it opens. It goes to a different side if there is no room. */
  side?: 'top' | 'bottom' | 'left' | 'right';
  align?: 'start' | 'center' | 'end';
}

type PopoverName<Heading extends ReactNode, Label extends string> =
  | { title?: never; hideTitle?: never; 'aria-label': Name<Label> }
  | {
      /** The name of the popover, at its top. Without a title, `aria-label` is necessary. */
      title: Title<Heading>;
      /** Keeps the title for a screen reader only. */
      hideTitle?: boolean;
      'aria-label'?: never;
    };

export type PopoverProps<Heading extends ReactNode = ReactNode, Label extends string = string> = PopoverBase &
  PopoverName<Heading, Label> &
  Closing &
  InitialFocus &
  FinalFocus &
  (
    | Anchored<PopupAnchor>
    | (OpenablePopup & {
        /** The button that opens it. */
        trigger: ReactElement;
        anchor?: never;
      })
  );

/** A small panel beside a button or a different place, for details or a few controls. The page stays in use. */
export const Popover = withRef(function Popover<Heading extends ReactNode, Label extends string>(
  {
    trigger,
    anchor,
    title,
    hideTitle = false,
    description,
    side = 'bottom',
    align = 'start',
    open,
    defaultOpen,
    onOpenChange,
    onClosed,
    initialFocus,
    finalFocus,
    className,
    onKeyDown,
    onFocus,
    children,
    ...rest
  }: PopoverProps<Heading, Label>,
  ref: ForwardedRef<HTMLDivElement>,
): ReactElement {
  const [direction, read] = useDirectionOf();
  const left = useRef(false);
  const { root, shown, change } = usePopup(
    {
      open,
      defaultOpen,
      onOpenChange: (next: boolean, details: OpenDetails): void => {
        left.current = details.reason === 'outside' || details.reason === 'focus';
        onOpenChange?.(next, details);
      },
      onClosed,
    },
    read,
    (from) => isOn(controlOf(anchor), from),
  );
  useEffect(() => {
    if (shown && anchor) read(elementOf(anchor));
  }, [shown, anchor, read]);
  usePressOn(shown, anchor, () => change(false, 'press'));
  const place = usePlace(anchor);
  const final = finalOf(finalFocus);
  return (
    <BasePopover.Root {...root}>
      {trigger ? <BasePopover.Trigger ref={read} render={trigger} /> : null}
      <BasePopover.Portal container={usePortalContainer()}>
        <BasePopover.Positioner
          className="nd-positioner nd-popover-place nd"
          positionMethod="fixed"
          dir={direction}
          anchor={trigger ? undefined : place}
          side={oneOf(side, ['top', 'bottom', 'left', 'right'], 'bottom')}
          align={oneOf(align, ['start', 'center', 'end'], 'start')}
          sideOffset={6}
          collisionPadding={8}
        >
          <BasePopover.Popup
            {...rest}
            ref={ref}
            render={openAs('popover')}
            onKeyDown={ownKeys(onKeyDown)}
            onFocus={(event) => {
              onFocus?.(event);
              keepSelected(anchor, event.target);
            }}
            initialFocus={focusOf(initialFocus)}
            // The page stays in use. If the user went to a different control, the focus stays there.
            finalFocus={
              final
                ? () =>
                    left.current && isOutside()
                      ? false
                      : typeof final === 'function'
                        ? final()
                        : final.current
                : final
            }
            className={cx('nd-popup nd-popover', className)}
          >
            {title ? (
              <BasePopover.Title className={hideTitle ? 'nd-hidden nd' : 'nd-popover-title nd'}>
                {title}
              </BasePopover.Title>
            ) : null}
            {description ? (
              <BasePopover.Description className="nd-popover-description nd">
                {description}
              </BasePopover.Description>
            ) : null}
            {children ? <ScrollBody className="nd-popover-body nd">{children}</ScrollBody> : null}
          </BasePopover.Popup>
        </BasePopover.Positioner>
      </BasePopover.Portal>
    </BasePopover.Root>
  );
});

/** An anchor that the user can press. A selected text is no control: a press on it is a press outside. */
function controlOf(anchor: PopupAnchor | null | undefined): Element | null {
  return anchor instanceof Range ? null : elementOf(anchor);
}

/**
 * While the popover is open, a press on its anchor closes it. The application does not get this press, because it would
 * open the popover again.
 */
function usePressOn(shown: boolean, anchor: PopupAnchor | null | undefined, close: () => boolean): void {
  const latest = useRef(close);
  useEffect(() => {
    latest.current = close;
  });
  useEffect(() => {
    if (!shown || !anchor) return undefined;
    // The end of the press that opened it does not close it.
    let started = false;
    const isMine = ({ target }: Event): boolean =>
      target instanceof Node && controlOf(anchor)?.contains(target) === true;
    const down = (event: Event): void => {
      started = isMine(event);
    };
    const click = (event: MouseEvent): void => {
      // A key and a screen reader make a click without a press of the pointer.
      if (!isMine(event) || (event.detail > 0 && !started) || !latest.current()) return;
      event.preventDefault();
      event.stopImmediatePropagation();
    };
    window.addEventListener('pointerdown', down, true);
    window.addEventListener('click', click, true);
    return () => {
      window.removeEventListener('pointerdown', down, true);
      window.removeEventListener('click', click, true);
    };
  }, [shown, anchor]);
}

/** A press on the anchor closes it in its own way, and is not a press outside. */
function isOn(anchor: Element | null, { reason, event }: BaseChange): boolean {
  if (reason !== 'outside-press' && reason !== 'focus-out') return false;
  const target = event instanceof FocusEvent ? event.relatedTarget : event.target;
  return target instanceof Node && anchor !== null && anchor.contains(target);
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

interface Place {
  getBoundingClientRect: () => DOMRect;
  contextElement?: Element;
}

/** Gives the place of the anchor. A text or an element that goes away keeps its last place. */
function usePlace(anchor: PopupAnchor | null | undefined): () => Place {
  const last = useRef<DOMRect>(undefined);
  return useMemo(
    () => () => {
      const around = elementOf(anchor);
      return {
        getBoundingClientRect: () => {
          const box = boxOf(anchor);
          if (box) last.current = new DOMRect(box.left, box.top, box.right - box.left, box.bottom - box.top);
          return (last.current ??= new DOMRect(innerWidth / 2, innerHeight / 3, 0, 0));
        },
        ...(around ? { contextElement: around } : undefined),
      };
    },
    [anchor],
  );
}

/** The focus is on something of the page, and not in a popup. */
function isOutside(): boolean {
  const { activeElement, body } = document;
  return activeElement !== null && activeElement !== body && !activeElement.closest('.nd-popup');
}
