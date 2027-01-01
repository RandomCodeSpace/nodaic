import { useRef, useState, type ReactElement } from 'react';
import { LightboxDialog } from './lightbox-dialog.tsx';
import type { LightboxImage } from './lightbox.tsx';

interface LargeView {
  /** The number of the picture that is large now */
  shown: number | undefined;
  show: (index: number) => void;
  /** It stands beside the pictures. A page can have many of them, so the window comes with the first press. */
  view: ReactElement | null;
}

/** One large view for some pictures. At its end, the focus goes to the picture that the person looked at last. */
export function useLargeView(
  /** The name of the window. Without it, it is the one of the picture. */
  label: string | undefined,
  images: readonly LightboxImage[],
  /** The place of a picture in the page */
  placeOf: (index: number) => HTMLElement | null | undefined,
): LargeView {
  const back = useRef<HTMLElement | null>(null);
  const [shown, setShown] = useState<number>();
  const [open, setOpen] = useState(false);
  const go = (index: number): void => {
    setShown(index);
    back.current = placeOf(index) ?? null;
  };
  const image = images[shown ?? 0];
  return {
    shown,
    show: (index) => {
      go(index);
      setOpen(true);
    },
    view:
      shown === undefined ? null : (
        <LightboxDialog
          noButton
          label={label ?? image?.fileName ?? image?.alt ?? ''}
          images={images}
          value={shown}
          onValueChange={go}
          open={open}
          onOpenChange={setOpen}
          onClosed={() => setShown(undefined)}
          finalFocus={back}
        />
      ),
  };
}
