'use client';

import { useRef, type ForwardedRef, type ReactElement } from 'react';
import type { PictureFile } from './lightbox.tsx';
import type { NativeProps } from './native-props.ts';
import { PictureButton, splitPicture, type PictureAttributes } from './picture-button.tsx';
import { useJoinedRef } from './use-joined-ref.ts';
import { useLargeView } from './use-large-view.tsx';
import { withRef } from './with-ref.ts';
import { useWords } from './words.tsx';

interface ProseImageBase extends Omit<NativeProps<'button'>, 'children' | 'value' | keyof PictureAttributes> {
  src: string;
  /** What the picture shows. It is also the name of the button, and the text if the picture cannot load. */
  alt: string;
  /** The size of the picture in pixels. Without both, its place has a fixed form until the picture is there. */
  width?: number;
  height?: number;
  /**
   * `small` is the complete picture, at most 7.5 rem high and 16 rem wide, for example a picture that a person sent. For some
   * thumbnails in one line, use `ImageStrip`.
   */
  size?: 'medium' | 'small';
}

export type ProseImageProps = ProseImageBase & PictureAttributes & PictureFile;

/**
 * A picture in `Prose`. Its place has its size before the picture is there, so no text moves. A press shows it large.
 * Use it for the element `img` if a library makes React elements from your Markdown.
 */
export const ProseImage = withRef(function ProseImage(
  { size = 'medium', fileName, facts, original, download, onClick, ...props }: ProseImageProps,
  ref: ForwardedRef<HTMLButtonElement>,
): ReactElement {
  const words = useWords();
  const button = useRef<HTMLButtonElement>(null);
  const joined = useJoinedRef(button, ref);
  const [picture, rest] = splitPicture(props);
  const alt = picture.alt || words.image;
  const file = { fileName, facts, original, download };
  const { show, view } = useLargeView(alt, [{ ...picture, alt, ...file }], () => button.current);
  return (
    <>
      <PictureButton
        {...rest}
        ref={joined}
        picture={picture}
        size={size === 'small' ? 'small' : undefined}
        onClick={(event) => {
          onClick?.(event);
          if (!event.defaultPrevented) show(0);
        }}
      />
      {view}
    </>
  );
});
