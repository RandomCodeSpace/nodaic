'use client';
import { useState, type ForwardedRef, type ReactElement } from 'react';
import { ActionDialog } from './action-dialog.tsx';
import { MinusIcon, PlusIcon } from './icons.tsx';
import type { LightboxProps } from './lightbox.tsx';
import { withRef } from './with-ref.ts';
import { useWords } from './words.tsx';

/** `Lightbox`, and with `noButton` only its window for a different button. */
export const LightboxDialog = withRef(function LightboxDialog<Label extends string, Alt extends string>(
  {
    images,
    value,
    defaultValue = 0,
    onValueChange,
    onClosed,
    ...rest
  }: LightboxProps<Label, Alt> & { noButton?: boolean },
  ref: ForwardedRef<HTMLButtonElement>,
): ReactElement {
  const words = useWords();
  const [local, setLocal] = useState(defaultValue);
  const [zoom, setZoom] = useState(1);
  const index = Math.max(0, Math.min(images.length - 1, value ?? local));
  const image = images[index];
  function move(delta: number): void {
    if (images.length < 2) return;
    const next = (index + delta + images.length) % images.length;
    setZoom(1);
    setLocal(next);
    onValueChange?.(next);
  }
  return (
    <ActionDialog
      {...rest}
      ref={ref}
      disabled={rest.disabled || !image}
      popupClass="nd-lightbox nd"
      onClosed={() => {
        setZoom(1);
        onClosed?.();
      }}
      popupKeyDown={(event) => {
        if (event.ctrlKey || event.metaKey || event.altKey) return;
        if (
          zoom > 1 &&
          event.target instanceof Element &&
          event.target.classList.contains('nd-image-view') &&
          event.key.startsWith('Arrow')
        )
          return;
        const rtl = getComputedStyle(event.currentTarget).direction === 'rtl';
        switch (event.key) {
          case 'ArrowRight':
            move(rtl ? -1 : 1);
            break;
          case 'ArrowLeft':
            move(rtl ? 1 : -1);
            break;
          case '+':
            setZoom(Math.min(3, zoom + 1));
            break;
          case '-':
            setZoom(Math.max(1, zoom - 1));
            break;
          default:
            return;
        }
        event.preventDefault();
      }}
    >
      <div className="nd-image-controls nd">
        <section
          className="nd-image-view nd"
          key={index}
          data-zoom={zoom}
          // oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- allow keyboard scrolling
          tabIndex={zoom > 1 ? 0 : undefined}
          aria-label={words.image}
        >
          {image ? (
            <img
              className="nd-part nd"
              crossOrigin={image.crossOrigin}
              referrerPolicy={image.referrerPolicy}
              srcSet={image.srcSet}
              src={image.src}
              alt={image.alt || words.image}
            />
          ) : null}
        </section>
        <button type="button" className="nd-button nd" disabled={images.length < 2} onClick={() => move(-1)}>
          {words.previous}
        </button>
        <span className="nd-part nd" dir="ltr" aria-live="polite">
          {index + 1} / {images.length}
        </span>
        <button type="button" className="nd-button nd" disabled={images.length < 2} onClick={() => move(1)}>
          {words.next}
        </button>
        <button
          type="button"
          aria-label={words.zoomOut}
          className="nd-button nd-icon-button nd"
          aria-disabled={zoom === 1}
          onClick={() => setZoom(Math.max(1, zoom - 1))}
        >
          <MinusIcon />
        </button>
        <button
          type="button"
          aria-label={words.zoomIn}
          className="nd-button nd-icon-button nd"
          aria-disabled={zoom === 3}
          onClick={() => setZoom(Math.min(3, zoom + 1))}
        >
          <PlusIcon />
        </button>
      </div>
    </ActionDialog>
  );
});
