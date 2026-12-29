'use client';

import { useRef, type ForwardedRef, type ReactElement, type RefObject } from 'react';
import { useLayoutEffect } from './use-layout-effect.ts';
import { createPortal } from 'react-dom';
import { Choices, useElementOf, type ChoiceField, type ChoicesBase } from './choices.tsx';
import { cx } from './cx.ts';
import { oneOf } from './one-of.ts';
import { usePortalContainer } from './theme.tsx';
import { withRef } from './with-ref.ts';

type Side = 'top' | 'bottom';

/** A ref to an element, or to a place in the window without one, for example the cursor in a text. */
export type ChoiceAnchor = RefObject<Pick<Element, 'getBoundingClientRect'> | null>;

export interface ChoicePopupProps<
  Value extends string = string,
  Label extends string = string,
  Own extends string = string,
> extends ChoicesBase<Value, Label, Own> {
  /** The field, or a part with the field in it. The popup is beside this element. */
  field: ChoiceField;
  /**
   * The popup is beside this element and not beside the field, for example a box with more than one field. An object with
   * `getBoundingClientRect` is a place without an element. Give a new object when the place changes.
   */
  anchor?: ChoiceAnchor;
  open: boolean;
  /** The user pressed Escape or left the field. The popup never opens itself. */
  onClose: () => void;
  /** Where it opens. It goes to the other side if there is no room. */
  side?: Side;
}

/** A list of choices beside a text field, which completes what the user types. The focus stays in the field. */
export const ChoicePopup = withRef(function ChoicePopup<
  Value extends string,
  Label extends string,
  Own extends string,
>(
  { field, anchor, open, side = 'bottom', className, ...rest }: ChoicePopupProps<Value, Label, Own>,
  ref: ForwardedRef<HTMLDivElement>,
): ReactElement | null {
  const element = useElementOf(field);
  const beside = useElementOf<Pick<Element, 'getBoundingClientRect'>>(anchor ?? field);
  const container = usePortalContainer();
  if (!open || !element || !beside) return null;
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- inside, a value is only a text
  const all = rest as unknown as Omit<Parameters<typeof Choices>[0], 'kind' | 'root'>;
  // A dialog hides what is outside of it from a screen reader.
  const around = element.closest<HTMLElement>('dialog, [data-base-ui-portal]');
  const target = around && !(container && around.contains(container)) ? around : (container ?? document.body);
  return createPortal(
    <Place beside={beside} field={element} side={oneOf(side, ['top', 'bottom'], 'bottom')}>
      <Choices
        {...all}
        root={ref}
        element={element}
        kind="popup"
        className={cx('nd-popup nd-choices-popup', className)}
      />
    </Place>,
    target,
  );
});

const gap = 6;
const edge = 8;

function Place({
  beside,
  field,
  side,
  children,
}: {
  beside: Pick<Element, 'getBoundingClientRect'>;
  field: HTMLElement;
  side: Side;
  children: ReactElement;
}): ReactElement {
  const box = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const update = (): void => {
      if (box.current)
        place(box.current, beside.getBoundingClientRect(), side, getComputedStyle(field).direction);
    };
    update();
    const size = new ResizeObserver(update);
    size.observe(beside instanceof Element ? beside : field);
    const view = window.visualViewport;
    window.addEventListener('scroll', update, { capture: true, passive: true });
    window.addEventListener('resize', update);
    view?.addEventListener('resize', update);
    view?.addEventListener('scroll', update);
    return () => {
      size.disconnect();
      window.removeEventListener('scroll', update, { capture: true });
      window.removeEventListener('resize', update);
      view?.removeEventListener('resize', update);
      view?.removeEventListener('scroll', update);
    };
  }, [beside, field, side]);
  return (
    <div ref={box} className="nd-positioner nd-choices-place">
      {children}
    </div>
  );
}

/**
 * Puts the box above or below the field. The side depends on the room for a full list, and not on the rows, so a new
 * list does not move it. Above the field, the lower edge of the box is fixed.
 */
function place(box: HTMLElement, from: DOMRect, side: Side, direction: string): void {
  const { clientWidth, clientHeight } = document.documentElement;
  // The keyboard of a phone makes only the visual part smaller.
  const view = window.visualViewport;
  const start = view?.offsetTop ?? 0;
  const end = start + (view?.height ?? clientHeight);
  const room = { top: from.top - start - gap - edge, bottom: end - from.bottom - gap - edge };
  const other = side === 'top' ? 'bottom' : 'top';
  const full = Math.min(300, clientHeight * 0.4) + 90;
  const to = room[side] < full && room[other] > room[side] ? other : side;
  box.dir = direction;
  box.dataset['side'] = to;
  box.style.setProperty('--nd-choices-room', `${String(Math.max(Math.floor(room[to]), 96))}px`);
  box.style.translate = 'none';
  // A parent with a transform moves the zero of the box.
  const zero = box.getBoundingClientRect();
  const wished = direction === 'rtl' ? from.right - zero.width : from.left;
  const x = Math.max(edge, Math.min(wished, clientWidth - zero.width - edge)) - zero.left;
  const y = to === 'top' ? from.top - gap - zero.bottom : from.bottom + gap - zero.top;
  box.style.translate = `${String(Math.round(x))}px ${String(Math.round(y))}px`;
}
