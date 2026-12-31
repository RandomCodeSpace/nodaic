import { useRef, type ForwardedRef, type ReactElement } from 'react';
import { boxOf, elementOf, type Box, type PopupAnchor } from './anchor.ts';
import { cx } from './cx.ts';
import { joinHandlers } from './join-handlers.ts';
import { LayerPlace } from './layer-place.tsx';
import type { NativeProps } from './native-props.ts';
import { followAnchor, placePopover, type Side, type Wish } from './popover-place.ts';
import { finalOf, type FinalFocus, type Popup, type PopupKind } from './popup.ts';
import { useJoinedRef } from './use-joined-ref.ts';
import { useLayer } from './use-layer.ts';
import { useLayoutEffect } from './use-layout-effect.ts';
import { withRef } from './with-ref.ts';

export interface FloatingProps extends Omit<NativeProps<'div'>, 'title'>, FinalFocus {
  kind: PopupKind;
  state: Pick<Popup, 'leave'>;
  /** What it stands at. */
  anchor: PopupAnchor | (() => Element | null) | null | undefined;
  /** What a person sees as its button. A press on it is not a press outside. */
  control: () => Element | null;
  /** With it, a press on the control closes the popup. A trigger does this itself. */
  closesOnControl?: boolean;
  wish: Wish;
  /** The classes of the popup, complete. */
  className: string;
  /** The class of the box around the popup, which has the place. */
  around: string;
  direction?: 'ltr' | 'rtl' | undefined;
  /** What gets the focus at the start. `null` is the popup, and `false` moves nothing. */
  first: (popup: HTMLElement) => HTMLElement | null | false;
  /** Runs after each change of the place. */
  onPlace?: (popup: HTMLElement, from: Box, side: Side) => void;
}

/** A popup beside something in the page, which stays in use. It is in the page only while it is open. */
export const Floating = withRef(function Floating(
  props: FloatingProps,
  ref: ForwardedRef<HTMLDivElement>,
): ReactElement {
  return (
    <LayerPlace>
      <Panel {...props} ref={ref} />
    </LayerPlace>
  );
});

const Panel = withRef(function Panel(
  {
    kind,
    state,
    anchor,
    control,
    closesOnControl = false,
    wish,
    around,
    direction,
    first,
    finalFocus,
    onPlace,
    className,
    ...rest
  }: FloatingProps,
  ref: ForwardedRef<HTMLDivElement>,
): ReactElement {
  const popup = useRef<HTMLDivElement>(null);
  const joined = useJoinedRef(popup, ref);
  const { side, align, gap, least = 0, edge = 8 } = wish;
  const last = useRef<Box | null>(null);
  const tell = useRef(onPlace);
  useLayoutEffect(() => {
    tell.current = onPlace;
  });
  // It is at its place before it gets the focus.
  useLayoutEffect(() => {
    const element = popup.current;
    const box = element?.parentElement;
    if (!element || !box) return undefined;
    const target = typeof anchor === 'function' ? anchor() : anchor;
    const update = (): void => {
      // A text or an element that goes away keeps its last place.
      const from = boxOf(target) ?? last.current ?? middle();
      last.current = from;
      const to = placePopover(box, element, from, { side, align, gap, least, edge });
      tell.current?.(element, from, to);
    };
    return followAnchor(element, elementOf(target), update);
  }, [anchor, side, align, gap, least, edge, direction]);
  const layer = useLayer({
    popup,
    modal: false,
    leave: state.leave,
    first,
    finalFocus: finalOf(finalFocus),
    control,
    closesOnControl,
    closesHidden: true,
  });
  return (
    <div className={cx(around)} dir={direction}>
      <div
        // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- a `dialog` of the browser is above the messages, and they would wait
        role="dialog"
        tabIndex={-1}
        {...joinHandlers(rest, layer)}
        ref={joined}
        data-nd-popup={kind}
        className={className}
      />
    </div>
  );
});

function middle(): Box {
  const [x, y] = [window.innerWidth / 2, window.innerHeight / 3];
  return { left: x, top: y, right: x, bottom: y };
}
