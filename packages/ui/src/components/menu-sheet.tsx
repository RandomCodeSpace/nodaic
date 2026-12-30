import {
  useContext,
  useLayoutEffect,
  useRef,
  type ReactElement,
  type ReactNode,
  type RefObject,
} from 'react';
import { IconButton } from './button.tsx';
import { CloseButton } from './close-button.tsx';
import { ArrowLeftIcon } from './icons.tsx';
import { closeAll } from './menu-control.ts';
import { LayerContext } from './menu-layer.ts';
import { ScrollBody, type BoxProps } from './scroll-body.tsx';
import { addShade } from './shades.ts';
import { followPull } from './window-place.ts';
import { useWords } from './words.tsx';

/** A small screen that a person uses with a finger. */
export function isPhone(): boolean {
  return matchMedia('(width < 30rem) and (pointer: coarse)').matches;
}

interface SheetProps {
  box: RefObject<HTMLDivElement | null>;
  title: ReactNode;
  titleId: string;
  /** The attributes of the list. The title and the buttons are not in it, because a menu can have only items. */
  list: BoxProps;
  children: ReactNode;
}

/** A menu at the bottom of a phone, in the form of all windows there. See `dialog.css`. */
export function MenuSheet({ box, title, titleId, list, children }: SheetProps): ReactElement {
  const layer = useContext(LayerContext);
  const shade = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => (shade.current ? addShade(shade.current) : undefined), []);
  useLayoutEffect(
    () => (box.current ? followPull(box.current, () => closeAll(layer?.current ?? null, 'pull')) : undefined),
    [box, layer],
  );
  return (
    <>
      <div ref={shade} className="nd-backdrop nd-menu-shade nd" />
      {/* The title and the button stand beside the menu. A screen reader stays in the sheet, and knows what they belong to. */}
      <div
        ref={box}
        // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- a `dialog` element would go to the top layer, with a shade of its own
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="nd-positioner nd-modal nd-sheet nd-menu-sheet nd"
      >
        <div className="nd-modal-handle nd" aria-hidden="true" />
        <h2 id={titleId} className="nd-modal-title nd">
          {title}
        </h2>
        <Body list={list}>{children}</Body>
        <CloseButton
          className="nd-modal-close nd"
          onClick={() => closeAll(layer?.current ?? null, 'close-button')}
        />
      </div>
    </>
  );
}

/** A submenu in the same sheet. It takes the place of the list that it belongs to, and has a way back. */
export function MenuPage({
  box,
  title,
  titleId,
  list,
  onBack,
  children,
}: SheetProps & { onBack: () => void }): ReactElement {
  const words = useWords();
  return (
    <div ref={box} className="nd-menu-page nd">
      <div className="nd-menu-head nd">
        <IconButton label={words.back} tone="neutral" className="nd-menu-back nd" onClick={onBack}>
          <ArrowLeftIcon />
        </IconButton>
        <h2 id={titleId} className="nd-modal-title nd">
          {title}
        </h2>
      </div>
      <Body list={list}>{children}</Body>
    </div>
  );
}

function Body({ list, children }: Pick<SheetProps, 'list' | 'children'>): ReactElement {
  return (
    <ScrollBody className="nd-menu-body nd" box={list}>
      {children}
    </ScrollBody>
  );
}
