'use client';

import { useEffect, useRef, useState, type ForwardedRef, type ReactElement } from 'react';
import { cx } from './cx.ts';
import { ImageIcon } from './icons.tsx';
import { LightboxDialog } from './lightbox-dialog.tsx';
import type { NativeProps } from './native-props.ts';
import { useJoinedRef } from './use-joined-ref.ts';
import { withRef } from './with-ref.ts';
import { useWords } from './words.tsx';

export interface ProseImageProps extends Omit<NativeProps<'button'>, 'children' | 'value'> {
  src: string;
  /** What the picture shows. It is also the name of the button, and the text if the picture cannot load. */
  alt: string;
  /** The size of the picture in pixels. Without both, the picture gets a box with a fixed form. */
  width?: number;
  height?: number;
}

/**
 * A picture in `Prose`. Its place has its size before the picture is there, so no text moves. A press shows it large.
 * Use it for the element `img` if a library makes React elements from your Markdown.
 */
export const ProseImage = withRef(function ProseImage(
  { src, alt, width, height, className, onClick, ...rest }: ProseImageProps,
  ref: ForwardedRef<HTMLButtonElement>,
): ReactElement {
  const words = useWords();
  const image = useRef<HTMLImageElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const joined = useJoinedRef(button, ref);
  const [failed, setFailed] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const [used, setUsed] = useState(false);
  // A picture in server HTML can fail before the page starts.
  useEffect(() => {
    const { current } = image;
    if (current?.complete && current.naturalWidth === 0) setFailed(src);
  }, [src]);
  const name = alt || words.image;
  const sized = width !== undefined && height !== undefined && width > 0 && height > 0;

  if (failed === src)
    return (
      <span className={cx('nd-prose-image', className)} data-failed="">
        <ImageIcon />
        <span className="nd-prose-image-name nd">{name}</span>
      </span>
    );
  return (
    <>
      <button
        type="button"
        {...rest}
        ref={joined}
        className={cx('nd-prose-image', className)}
        data-sized={sized ? '' : undefined}
        aria-haspopup="dialog"
        onClick={(event) => {
          onClick?.(event);
          if (event.defaultPrevented) return;
          setUsed(true);
          setOpen(true);
        }}
      >
        <img
          ref={image}
          className="nd-part nd"
          src={src}
          alt={name}
          width={sized ? width : undefined}
          height={sized ? height : undefined}
          loading="lazy"
          decoding="async"
          onError={() => setFailed(src)}
        />
      </button>
      {/* A page can have many pictures, so the window comes with the first press. */}
      {used ? (
        <LightboxDialog
          noButton
          label={name}
          images={[{ src, alt: name }]}
          open={open}
          onOpenChange={setOpen}
          onClosed={() => setUsed(false)}
          finalFocus={button}
        />
      ) : null}
    </>
  );
});
