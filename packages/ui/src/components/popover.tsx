'use client';

import { Popover as BasePopover } from '@base-ui/react/popover';
import {
  useEffect,
  useLayoutEffect,
  useId,
  useMemo,
  useRef,
  type ForwardedRef,
  type ReactElement,
  type ReactNode,
} from 'react';
import { boxOf, elementOf, type PopupAnchor } from './anchor.ts';
import type { Anchored, Name, OpenablePopup, Title } from './closed-types.ts';
import { cx } from './cx.ts';
import { useDirectionOf } from './direction.ts';
import { hoverAttribute, useHover } from './hover-control.ts';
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
  type FocusTarget,
  type InitialFocus,
  type OpenDetails,
} from './popup.ts';
import { ScrollBody } from './scroll-body.tsx';
import type { MoreBelow } from './scroll-more.tsx';
import { controlOf, useOpenControl } from './open-control.ts';
import { usePortalContainer } from './theme.tsx';
import { useJoinedRef } from './use-joined-ref.ts';
import { WindowHead } from './window-head.tsx';
import { withRef } from './with-ref.ts';

interface PopoverBase extends Omit<NativeProps<'div'>, 'title' | 'aria-label'> {
  /** One or two sentences below the title. */
  description?: ReactNode;
  /** Says "More below" at the lower edge while something is there, or your words. A press goes on by one view. */
  more?: MoreBelow;
  /** Where it opens. It goes to a different side if there is no room. */
  side?: 'top' | 'bottom' | 'left' | 'right';
  align?: 'start' | 'center' | 'end';
}

type PopoverName<Heading extends ReactNode, Label extends string> =
  | { title?: never; hideTitle?: never; aside?: never; 'aria-label': Name<Label> }
  | {
      /** The name of the popover, at its top. Without a title, `aria-label` is necessary. */
      title: Title<Heading>;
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
        anchor?: never;
      } & Hovers)
  );

/** A small panel beside a button or a different place, for details or a few controls. The page stays in use. */
export const Popover = withRef(function Popover<Heading extends ReactNode, Label extends string>(
  {
    trigger,
    anchor,
    title,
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
    className,
    onKeyDown,
    onFocus,
    onPointerDown,
    children,
    ...rest
  }: PopoverProps<Heading, Label>,
  ref: ForwardedRef<HTMLDivElement>,
): ReactElement {
  const [direction, read] = useDirectionOf();
  const left = useRef(false);
  const popup = useRef<HTMLDivElement>(null);
  const joined = useJoinedRef(popup, ref);
  const button = useRef<HTMLElement>(null);
  const state = usePopup(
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
  const { root, shown, light, change } = state;
  const hoverName = useId();
  useHover(hoverName, openOnHover, { openDelay, closeDelay, shown, light, change, popup });
  useEffect(() => {
    if (shown && anchor) read(elementOf(anchor));
  }, [shown, anchor, read]);
  usePressOn(shown, anchor, () => change(false, 'press'));
  useOpenControl(shown, anchor);
  const openOrKeep: typeof root.onOpenChange = (next, base) => {
    if (!light || base.reason !== 'trigger-press') {
      root.onOpenChange(next, base);
      return;
    }
    // The pointer opened it, and this press keeps it open. From now on, it is as after a press.
    base.cancel();
    state.keep();
    if (popup.current) goInto(popup.current, focusOf(initialFocus));
  };
  const place = usePlace(anchor);
  const trigged = useJoinedRef(read, button);
  const final = finalOf(finalFocus);
  const wasLight = useRef(false);
  useEffect(() => {
    if (shown) wasLight.current = light;
  });
  const giveBack = (): HTMLElement | false | null => {
    // What the pointer opened never had the focus. The page stays in use: if the user went to a different control, the
    // focus stays there.
    if (final === false || wasLight.current || (left.current && isOutside())) return false;
    const found = typeof final === 'function' ? final() : final?.current;
    return found ?? (openOnHover ? button.current : null);
  };
  return (
    <BasePopover.Root {...root} onOpenChange={openOrKeep}>
      {trigger ? (
        <BasePopover.Trigger
          ref={trigged}
          render={trigger}
          {...(openOnHover ? { [hoverAttribute]: hoverName } : undefined)}
        />
      ) : null}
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
            ref={joined}
            render={openAs('popover')}
            onKeyDown={ownKeys(onKeyDown)}
            onFocus={(event) => {
              onFocus?.(event);
              state.keep();
              keepSelected(anchor, event.target);
            }}
            onPointerDown={(event) => {
              onPointerDown?.(event);
              state.keep();
            }}
            initialFocus={light ? false : focusOf(initialFocus)}
            finalFocus={final || openOnHover ? giveBack : final}
            className={cx('nd-popup nd-popover', className)}
          >
            <WindowHead
              title={
                title ? (
                  <BasePopover.Title className={hideTitle ? 'nd-hidden nd' : 'nd-popover-title nd'}>
                    {title}
                  </BasePopover.Title>
                ) : null
              }
              aside={aside}
            />
            {description ? (
              <BasePopover.Description className="nd-popover-description nd">
                {description}
              </BasePopover.Description>
            ) : null}
            {children ? (
              <ScrollBody className="nd-popover-body nd" more={more}>
                {children}
              </ScrollBody>
            ) : null}
          </BasePopover.Popup>
        </BasePopover.Positioner>
      </BasePopover.Portal>
    </BasePopover.Root>
  );
});

/** Moves the focus into a popover that is open already. */
function goInto(popup: HTMLElement, target: FocusTarget | undefined): void {
  if (target === false) return;
  const first = target?.current ?? popup.querySelector<HTMLElement>(controls) ?? popup;
  first.focus({ preventScroll: true });
}

/**
 * While the popover is open, a press on its anchor closes it. The application does not get this press, because it would
 * open the popover again.
 */
function usePressOn(shown: boolean, anchor: PopupAnchor | null | undefined, close: () => boolean): void {
  const latest = useRef(close);
  useLayoutEffect(() => {
    latest.current = close;
  });
  useLayoutEffect(() => {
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

const controls =
  'a[href], button:not(:disabled), input:not(:disabled), select, textarea, [tabindex]:not([tabindex="-1"])';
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
