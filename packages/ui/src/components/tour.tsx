'use client';
import { Popover } from '@base-ui/react/popover';
import { useEffect, useState, type ForwardedRef, type ReactElement, type ReactNode } from 'react';
import type { Name } from './closed-types.ts';
import type { LaunchProps } from './action-dialog.tsx';
import { cx } from './cx.ts';
import { CloseIcon } from './icons.tsx';
import { ask, focusOf, openAs, ownKeys, rootOf, type OpenReason } from './popup.ts';
import { usePortalContainer } from './theme.tsx';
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
    defaultOpen = false,
    onOpenChange,
    onClosed,
    finalFocus,
    className,
    ...rest
  }: TourProps<Label, Heading>,
  ref: ForwardedRef<HTMLButtonElement>,
): ReactElement {
  const words = useWords();
  const [local, setLocal] = useState(defaultOpen);
  const [position, setIndex] = useState(0);
  const index = Math.max(0, Math.min(position, steps.length - 1));
  if (position !== index) setIndex(index);
  const visible = steps.length > 0 && (open ?? local);
  const step = steps[index];
  const container = usePortalContainer();
  useEffect(() => {
    if (visible) step?.target()?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    else setIndex(0);
  }, [visible, step]);
  function toggle(next: boolean, reason: OpenReason): boolean {
    const agreed = ask(onOpenChange, next, reason);
    if (agreed) setLocal(next);
    return agreed;
  }
  return (
    <Popover.Root
      {...rootOf({
        open: visible,
        onOpenChange: (next, { reason, cancel }) => {
          if (!toggle(next, reason)) cancel();
        },
        onClosed,
      })}
    >
      <Popover.Trigger
        {...rest}
        disabled={!step || rest.disabled}
        ref={ref}
        className={cx('nd-button', className)}
      >
        {label}
      </Popover.Trigger>
      <Popover.Portal container={container}>
        <Popover.Positioner anchor={step?.target} sideOffset={12} className="nd-tour-position nd">
          <Popover.Popup
            render={openAs('tour')}
            onKeyDown={ownKeys()}
            className="nd-tour nd"
            initialFocus
            finalFocus={focusOf(finalFocus)}
          >
            <Popover.Arrow className="nd-tour-arrow nd" />
            <div className="nd-part nd" aria-live="polite" aria-atomic="true">
              <Popover.Title className="nd-tour-title nd">{step?.title}</Popover.Title>
              <Popover.Description render={<div className="nd-part nd" />} className="nd-tour-text nd">
                {step?.description}
              </Popover.Description>
              <span className="nd-part nd" dir="ltr">
                {index + 1} / {steps.length}
              </span>
            </div>
            <Popover.Close
              className="nd-button nd-icon-button nd-tour-close nd"
              data-variant="quiet"
              aria-label={words.close}
            >
              <CloseIcon />
            </Popover.Close>
            <div className="nd-tour-actions nd">
              <button
                type="button"
                className="nd-button nd"
                aria-disabled={index === 0}
                onClick={() => setIndex(Math.max(0, index - 1))}
              >
                {words.back}
              </button>
              <button
                type="button"
                className="nd-button nd"
                data-variant="primary"
                onClick={() => {
                  if (index === steps.length - 1) toggle(false, 'done');
                  else setIndex(index + 1);
                }}
              >
                {index === steps.length - 1 ? words.finish : words.next}
              </button>
            </div>
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  );
});
