'use client';

import { useRef, useState, type ForwardedRef, type ReactElement } from 'react';
import type { Name } from './closed-types.ts';
import { cx } from './cx.ts';
import { LightboxDialog } from './lightbox-dialog.tsx';
import type { PictureFile } from './lightbox.tsx';
import type { NativeProps } from './native-props.ts';
import { PictureButton, type PictureAttributes } from './picture-button.tsx';
import { useScrollRow } from './scroll-row.ts';
import { useJoinedRef } from './use-joined-ref.ts';
import { withRef } from './with-ref.ts';

export interface StripImage<Alt extends string = string> extends PictureAttributes, PictureFile {
  src: string;
  /** What the picture shows. */
  alt: Name<Alt>;
  /** The size of the picture in pixels. With both, the thumbnail has the form of the picture. */
  width?: number;
  height?: number;
}

export interface ImageStripProps<Label extends string = string, Alt extends string = string> extends Omit<
  NativeProps<'ul'>,
  'children' | 'aria-label' | 'role'
> {
  /** The name of the list, for a screen reader. It is also the title of the large view. */
  label: Name<Label>;
  images: readonly StripImage<Alt>[];
}

/** Small pictures in one line, which scrolls to the side. A press shows a picture large, with the others beside it. */
export const ImageStrip = withRef(function ImageStrip<Label extends string, Alt extends string>(
  { label, images, className, ...rest }: ImageStripProps<Label, Alt>,
  ref: ForwardedRef<HTMLUListElement>,
): ReactElement {
  const list = useRef<HTMLUListElement>(null);
  const joined = useJoinedRef(list, ref);
  /** The thumbnail of the picture in the large view. It gets the focus at the end. */
  const back = useRef<HTMLElement | null>(null);
  const [shown, setShown] = useState<number | null>(null);
  const [open, setOpen] = useState(false);
  // For a browser that cannot move a soft edge with the scroll position.
  useScrollRow(list, true, '[data-shown]');
  // Inside, a text is only a text.
  const pictures: readonly StripImage[] = images;
  const go = (index: number): void => {
    setShown(index);
    back.current = list.current?.children[index]?.querySelector('button') ?? list.current;
  };
  return (
    <>
      <ul
        {...rest}
        ref={joined}
        // oxlint-disable-next-line jsx-a11y/no-redundant-roles -- Safari says it only with a role if there are no points
        role="list"
        aria-label={label}
        className={cx('nd-image-strip', className)}
      >
        {pictures.map((picture, index) => (
          <li
            // A picture can be there two times.
            key={`${String(index)} ${picture.src}`}
            className="nd-image-strip-item nd"
            data-shown={index === shown ? '' : undefined}
          >
            <PictureButton
              picture={picture}
              size="strip"
              onClick={() => {
                go(index);
                setOpen(true);
              }}
            />
          </li>
        ))}
      </ul>
      {shown === null ? null : (
        <LightboxDialog
          noButton
          label={label}
          images={pictures}
          value={shown}
          onValueChange={go}
          open={open}
          onOpenChange={setOpen}
          onClosed={() => setShown(null)}
          finalFocus={back}
        />
      )}
    </>
  );
});
