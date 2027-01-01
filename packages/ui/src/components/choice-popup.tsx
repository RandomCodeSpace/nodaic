'use client';

import { useRef, type ForwardedRef, type ReactElement, type RefObject } from 'react';
import { onPageAll } from './page-events.ts';
import { directionOf, isRtl } from './direction.ts';
import { useLayoutEffect } from './use-layout-effect.ts';
import { createPortal } from 'react-dom';
import { Choices, useElementOf, type ChoiceField, type ChoicesBase } from './choices.tsx';
import { cx } from './cx.ts';
import { oneOf } from './one-of.ts';
import { moveBeside, popupTarget, roomBeside } from './place-beside.ts';
import { useBack } from './popup.ts';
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
  /** `large` is for options with a long `detail`. In a narrow window, both have the same width. */
  size?: 'medium' | 'large';
}

/** A list of choices beside a text field, which completes what the user types. The focus stays in the field. */
export const ChoicePopup = withRef(function ChoicePopup<
  Value extends string,
  Label extends string,
  Own extends string,
>(
  {
    field,
    anchor,
    open,
    side = 'bottom',
    size = 'medium',
    className,
    ...rest
  }: ChoicePopupProps<Value, Label, Own>,
  ref: ForwardedRef<HTMLDivElement>,
): ReactElement | null {
  const element = useElementOf(field);
  const beside = useElementOf<Pick<Element, 'getBoundingClientRect'>>(anchor ?? field);
  const container = usePortalContainer();
  useBack(open, rest.onClose);
  if (!open || !element || !beside) return null;
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- inside, a value is only a text
  const all = rest as unknown as Omit<Parameters<typeof Choices>[0], 'kind' | 'root'>;
  return createPortal(
    <Place
      beside={beside}
      field={element}
      side={oneOf(side, ['top', 'bottom'], 'bottom')}
      size={oneOf(size, ['medium', 'large'], 'medium')}
    >
      <Choices
        {...all}
        root={ref}
        element={element}
        kind="popup"
        className={cx('nd-popup nd-choices-popup', className)}
      />
    </Place>,
    popupTarget(element, container),
  );
});

function Place({
  beside,
  field,
  side,
  size,
  children,
}: {
  beside: Pick<Element, 'getBoundingClientRect'>;
  field: HTMLElement;
  side: Side;
  size: 'medium' | 'large';
  children: ReactElement;
}): ReactElement {
  const box = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const update = (): void => {
      if (box.current)
        place(box.current, beside.getBoundingClientRect(), side, isRtl(field) ? 'right' : 'left');
    };
    update();
    const sizes = new ResizeObserver(update);
    sizes.observe(beside instanceof Element ? beside : field);
    const view = window.visualViewport;
    const end = onPageAll(['scroll', 'resize'], update);
    view?.addEventListener('resize', update);
    view?.addEventListener('scroll', update);
    return () => {
      sizes.disconnect();
      end();
      view?.removeEventListener('resize', update);
      view?.removeEventListener('scroll', update);
    };
  }, [beside, field, side, size]);
  return (
    <div
      ref={box}
      className="nd-positioner nd-choices-place nd"
      dir={directionOf(field)}
      data-side={side}
      data-size={size}
    >
      {children}
    </div>
  );
}

/**
 * Puts the box above or below the field. The side depends on the room for a full list, and not on the rows, so a new
 * list does not move it. Above the field, the lower edge of the box is fixed.
 */
function place(box: HTMLElement, from: DOMRect, side: Side, align: 'left' | 'right'): void {
  const full = Math.min(300, document.documentElement.clientHeight * 0.4) + 90;
  const to = roomBeside(from, side, full);
  // For this side, the CSS can hold the box at its lower edge.
  if (box.dataset['side'] !== to.side) box.dataset['side'] = to.side;
  // It measures the box, so it comes before the new room.
  moveBeside(box, from, to.side, align);
  box.style.setProperty('--nd-choices-room', `${String(Math.max(Math.floor(to.room), 96))}px`);
}
