'use client';
import { useContext, useRef, useState, type ForwardedRef, type ReactElement } from 'react';
import { ActionDialog } from './action-dialog.tsx';
import { focusOn } from './behind.ts';
import { Button, ButtonLink, IconButton } from './button.tsx';
import { ExternalIcon, MinusIcon, PlusIcon } from './icons.tsx';
import type { LightboxProps } from './lightbox.tsx';
import { safeHref } from './safe-href.ts';
import { useScrollMark } from './use-scroll-mark.ts';
import { ViewerContext } from './viewer-context.ts';
import { withRef } from './with-ref.ts';
import { useWords } from './words.tsx';

type DialogProps<Label extends string, Alt extends string> = LightboxProps<Label, Alt> & {
  noButton?: boolean;
};

/** `Lightbox`, and with `noButton` only its window for a different button. In a `ViewerPlace`, it opens there. */
export const LightboxDialog = withRef(function LightboxDialog<Label extends string, Alt extends string>(
  props: DialogProps<Label, Alt>,
  ref: ForwardedRef<HTMLButtonElement>,
): ReactElement {
  const place = useContext(ViewerContext);
  return place ? <place.Lightbox {...props} ref={ref} /> : <LightboxWindow {...props} ref={ref} />;
});

const LightboxWindow = withRef(function LightboxWindow<Label extends string, Alt extends string>(
  { images, value, defaultValue = 0, onValueChange, onClosed, ...rest }: DialogProps<Label, Alt>,
  ref: ForwardedRef<HTMLButtonElement>,
): ReactElement {
  useScrollMark();
  const words = useWords();
  const [local, setLocal] = useState(defaultValue);
  const [zoom, setZoom] = useState(1);
  /** The address that did not load, and how often a person tried it again. */
  const [failed, setFailed] = useState<string>();
  const [attempt, setAttempt] = useState(0);
  const view = useRef<HTMLElement>(null);
  const index = Math.max(0, Math.min(images.length - 1, value ?? local));
  const image = images[index];
  const original = safeHref(image?.original);
  function move(delta: number): void {
    if (images.length < 2) return;
    const next = (index + delta + images.length) % images.length;
    setZoom(1);
    setFailed(undefined);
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
        setFailed(undefined);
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
          ref={view}
          data-zoom={zoom}
          // oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- allow keyboard scrolling
          tabIndex={zoom > 1 ? 0 : undefined}
          aria-label={words.image}
        >
          {image && failed === image.src ? (
            <div className="nd-image-failed nd">
              <p className="nd-part nd" role="alert">
                {words.imageFailed(image.alt || words.image)}
              </p>
              <Button
                onClick={() => {
                  setFailed(undefined);
                  setAttempt(attempt + 1);
                  // The button goes away.
                  if (view.current) focusOn(view.current);
                }}
              >
                {words.tryAgain}
              </Button>
            </div>
          ) : image ? (
            <img
              key={attempt}
              className="nd-part nd"
              crossOrigin={image.crossOrigin}
              referrerPolicy={image.referrerPolicy}
              srcSet={image.srcSet}
              src={image.src}
              alt={image.alt || words.image}
              onError={() => setFailed(image.src)}
            />
          ) : null}
        </section>
        <Button disabled={images.length < 2} onClick={() => move(-1)}>
          {words.previous}
        </Button>
        <span className="nd-part nd" dir="ltr" aria-live="polite">
          {index + 1} / {images.length}
        </span>
        <Button disabled={images.length < 2} onClick={() => move(1)}>
          {words.next}
        </Button>
        <IconButton
          variant="secondary"
          label={words.zoomOut}
          aria-disabled={zoom === 1}
          onClick={() => setZoom(Math.max(1, zoom - 1))}
        >
          <MinusIcon />
        </IconButton>
        <IconButton
          variant="secondary"
          label={words.zoomIn}
          aria-disabled={zoom === 3}
          onClick={() => setZoom(Math.min(3, zoom + 1))}
        >
          <PlusIcon />
        </IconButton>
        {original === undefined ? null : (
          <ButtonLink href={original} target="_blank" variant="secondary">
            <ExternalIcon />
            {words.openOriginal}
          </ButtonLink>
        )}
      </div>
    </ActionDialog>
  );
});
