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
import type { Name } from './closed-types.ts';
import type { LaunchProps } from './action-dialog.tsx';
import { Button } from './button.tsx';
import { cx } from './cx.ts';
import { CloseButton } from './close-button.tsx';
import type { Box } from './anchor.ts';
import { Floating } from './floating.tsx';
import { Trigger } from './layer-place.tsx';
import { usePopup, useClosed } from './popup.ts';
import { tabStops } from './tab-stops.ts';
import { textOf, titleOf, WindowTitle } from './window-head.tsx';
import { withRef } from './with-ref.ts';
import { useWords } from './words.tsx';

export interface TourStep<Heading extends string = string> {
  /** Returns the element that the step points to. */
  target: () => Element | null;
  title: Name<Heading>;
  description: ReactNode;
}
interface TourSteps<Heading extends string> {
  steps: readonly TourStep<Heading>[];
}

export type TourProps<Label extends string = string, Heading extends string = string> = LaunchProps<Label> &
  TourSteps<Heading>;

export const Tour = withRef(function Tour<Label extends string, Heading extends string>(
  {
    steps,
    label,
    open,
    defaultOpen,
    onOpenChange,
    onClosed,
    finalFocus,
    className,
    ...rest
  }: TourProps<Label, Heading>,
  ref: ForwardedRef<HTMLButtonElement>,
): ReactElement {
  const words = useWords();
  const id = useId();
  const [position, setIndex] = useState(0);
  const index = Math.max(0, Math.min(position, steps.length - 1));
  if (position !== index) setIndex(index);
  const step = steps[index];
  const state = usePopup({ open, defaultOpen, onOpenChange });
  const visible = steps.length > 0 && state.shown;
  useClosed(visible, onClosed);
  const button = useRef<HTMLElement>(null);
  useEffect(() => {
    if (visible) step?.target()?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    else setIndex(0);
  }, [visible, step]);
  return (
    <>
      <Trigger popup={id} shown={visible} target={button} onPress={() => state.change(!visible, 'press')}>
        <button
          type="button"
          {...rest}
          ref={ref}
          disabled={!step || rest.disabled}
          className={cx('nd-button', className)}
        >
          {label}
        </button>
      </Trigger>
      {visible && step ? (
        <Floating
          id={id}
          kind="tour"
          state={state}
          anchor={step.target}
          control={() => button.current}
          wish={wish}
          around="nd-tour-position"
          first={(popup) => tabStops(popup, () => true)[0] ?? null}
          finalFocus={finalFocus}
          onPlace={pointTo}
          aria-labelledby={titleOf(id)}
          aria-describedby={textOf(id)}
          className="nd-tour nd"
        >
          <div className="nd-tour-arrow nd" aria-hidden="true" />
          <div className="nd-part nd" aria-live="polite" aria-atomic="true">
            <WindowTitle of={id} className="nd-tour-title nd">
              {step.title}
            </WindowTitle>
            <div id={textOf(id)} className="nd-tour-text nd">
              {step.description}
            </div>
            <span className="nd-tour-count nd" dir="ltr">
              {index + 1} / {steps.length}
            </span>
          </div>
          <CloseButton className="nd-tour-close nd" onClick={() => state.leave('close-button')} />
          <div className="nd-tour-actions nd">
            <Button aria-disabled={index === 0} onClick={() => setIndex(Math.max(0, index - 1))}>
              {words.back}
            </Button>
            <Button
              variant="primary"
              onClick={() => {
                if (index === steps.length - 1) state.change(false, 'done');
                else setIndex(index + 1);
              }}
            >
              {index === steps.length - 1 ? words.finish : words.next}
            </Button>
          </div>
        </Floating>
      ) : null}
    </>
  );
});

/** The arrow is 14 px wide, with 16 px beside it. */
const wish = { side: 'bottom', align: 'center', gap: 12, least: 15, edge: 5 } as const;

/** Puts the arrow at the middle of the target. */
function pointTo(popup: HTMLElement, { left, right }: Box, side: string): void {
  const arrow = popup.querySelector<HTMLElement>('.nd-tour-arrow');
  if (!arrow) return;
  const { offsetWidth: size } = arrow;
  const middle = Math.round((left + right - size) / 2 - popup.getBoundingClientRect().left);
  const to = Math.max(5, Math.min(middle, popup.clientWidth - size - 5));
  arrow.style.left = `${String(to)}px`;
  arrow.dataset['side'] = side;
}
