'use client';

import { Dialog } from '@base-ui/react/dialog';
import { useLayoutEffect, useRef, type ForwardedRef, type ReactElement } from 'react';
import type { PopupAnchor } from './anchor.ts';
import { cx } from './cx.ts';
import { useDirectionOf } from './direction.ts';
import type { firstFocus } from './first-focus.ts';
import type { NativeProps } from './native-props.ts';
import {
  finalOf,
  focusOf,
  openAs,
  ownKeys,
  usePopup,
  type BaseChange,
  type FinalFocus,
  type InitialFocus,
  type Part,
  type Popup,
  type PopupKind,
} from './popup.ts';
import { addShade, shadeOf } from './shades.ts';
import { usePortalContainer } from './theme.tsx';
import { useJoinedRef } from './use-joined-ref.ts';
import { standOnKeyboard } from './keyboard.ts';
import type { followPull } from './window-place.ts';
import { withRef } from './with-ref.ts';

export interface WindowState extends Popup {
  direction: 'ltr' | 'rtl' | undefined;
  read: (element: Element | null | undefined) => void;
}

export function useWindow(part: Part, stays?: (change: BaseChange) => boolean): WindowState {
  const [direction, read] = useDirectionOf();
  return { ...usePopup(part, read, stays), direction, read };
}

/** Puts a window beside its anchor and follows it. The result ends this. */
export type Stand = (popup: HTMLElement, anchor: PopupAnchor) => () => void;

interface PanelProps extends Omit<NativeProps<'div'>, 'title'>, InitialFocus, FinalFocus {
  kind: PopupKind;
  state: WindowState;
  /** What a window beside a control stands at. */
  anchor?: PopupAnchor | null | undefined;
  /** Only the windows with an anchor load it. */
  stand?: Stand;
  /** `firstFocus`, for a window with content of the application. The others have a field or a button for the first focus. */
  first?: typeof firstFocus;
  /** `followPull`. On a phone, a pull down closes the window. */
  pull?: typeof followPull;
}

/** How dark the page behind a window is. `strong` is for a picture or a drawing, so that a bright page does not take the eye. */
export type Shade = 'normal' | 'strong';

interface WindowProps extends PanelProps {
  trigger?: ReactElement | undefined;
  shade?: Shade | undefined;
}

/** All windows above the page: a dialog, a question, a drawer, a reader and a search. */
export const Window = withRef(function Window(
  { trigger, state, shade, ...panel }: WindowProps,
  ref: ForwardedRef<HTMLDivElement>,
): ReactElement {
  return (
    <Dialog.Root {...state.root}>
      {trigger ? <Dialog.Trigger ref={state.read} render={trigger} /> : null}
      <Dialog.Portal container={usePortalContainer()}>
        {/* The newest window is the last one in the page, so it dims each window below it. See `shades.ts`. */}
        <Dialog.Backdrop
          forceRender
          className="nd-backdrop nd"
          data-picture={shade === 'strong' || panel.kind === 'lightbox' ? '' : undefined}
        />
        <Panel {...panel} state={state} ref={ref} />
      </Dialog.Portal>
    </Dialog.Root>
  );
});

/** It is in the page only while the window is there, so a closed window follows nothing. */
const Panel = withRef(function Panel(
  {
    kind,
    state,
    anchor,
    stand,
    first,
    pull,
    initialFocus,
    finalFocus,
    className,
    onKeyDown,
    ...rest
  }: PanelProps,
  ref: ForwardedRef<HTMLDivElement>,
): ReactElement {
  const popup = useRef<HTMLDivElement>(null);
  const joined = useJoinedRef(popup, ref);
  const latest = useRef(state);
  useLayoutEffect(() => {
    latest.current = state;
  });
  const { shown } = state;
  useLayoutEffect(() => {
    const shade = shown && popup.current ? shadeOf(popup.current) : null;
    return shade ? addShade(shade) : undefined;
  }, [shown]);
  useLayoutEffect(() => (popup.current ? standOnKeyboard(popup.current) : undefined), []);
  useLayoutEffect(
    () =>
      pull && popup.current
        ? pull(popup.current, () => void latest.current.change(false, 'pull'))
        : undefined,
    [pull],
  );
  // While it closes, the application can have no anchor any more. The window stays where it is.
  useLayoutEffect(
    () => (anchor && stand && popup.current ? stand(popup.current, anchor) : undefined),
    [anchor, stand],
  );
  const start = (by: string): HTMLElement | null =>
    popup.current && (first?.(popup.current, by === 'touch') ?? null);
  return (
    <Dialog.Popup
      dir={state.direction}
      {...rest}
      ref={joined}
      render={openAs(kind)}
      onKeyDown={ownKeys(onKeyDown)}
      initialFocus={focusOf(initialFocus) ?? (first ? start : undefined)}
      finalFocus={finalOf(finalFocus)}
      className={cx('nd-modal', className)}
    />
  );
});
