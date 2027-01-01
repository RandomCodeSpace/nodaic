'use client';

import { useRef, useState, type ForwardedRef, type ReactElement } from 'react';
import { cx } from './cx.ts';
import { Trigger } from './layer-place.tsx';
import type { LightboxProps } from './lightbox.tsx';
import { ViewerOpening } from './viewer-opening.tsx';
import { useWindow } from './window.tsx';
import { withRef } from './with-ref.ts';
import { useWords } from './words.tsx';

/** `Lightbox` in a `ViewerPlace`. */
export const LightboxInPlace = withRef(function LightboxInPlace(
  {
    images,
    value,
    defaultValue = 0,
    onValueChange,
    label,
    open,
    defaultOpen,
    onOpenChange,
    onClosed,
    finalFocus,
    className,
    disabled = false,
    noButton = false,
    ...rest
  }: LightboxProps & { noButton?: boolean },
  ref: ForwardedRef<HTMLButtonElement>,
): ReactElement {
  const words = useWords();
  const button = useRef<HTMLElement>(null);
  // The place hears the Back button for all.
  const state = useWindow({ open, defaultOpen, onOpenChange, onClosed, closeOnBack: false });
  const [local, setLocal] = useState(defaultValue);
  const index = Math.max(0, Math.min(images.length - 1, value ?? local));
  const image = images[index];
  const name = image?.alt || words.image;
  // The button of a different part. It is the last one that a person pressed.
  const [before, setBefore] = useState<{ shown: boolean; current: HTMLElement | null }>({
    shown: false,
    current: null,
  });
  if (state.shown !== before.shown) {
    const active = typeof document === 'undefined' ? null : document.activeElement;
    setBefore({
      shown: state.shown,
      current: state.shown && active instanceof HTMLElement ? active : before.current,
    });
  }
  return (
    <>
      {noButton ? null : (
        <Trigger
          popup={state.id}
          shown={state.shown}
          target={button}
          onPress={() => void state.change(true, 'press')}
        >
          <button
            type="button"
            {...rest}
            disabled={disabled || !image}
            ref={ref}
            className={cx('nd-button', className)}
          >
            {label}
          </button>
        </Trigger>
      )}
      <ViewerOpening
        state={state}
        opener={noButton ? before : button}
        finalFocus={finalFocus}
        title={image?.fileName || name}
        facts={image?.facts}
        label={name}
        pictures={images}
        index={index}
        onMove={(delta) => {
          const next = (index + delta + images.length) % images.length;
          setLocal(next);
          onValueChange?.(next);
        }}
      />
    </>
  );
});
