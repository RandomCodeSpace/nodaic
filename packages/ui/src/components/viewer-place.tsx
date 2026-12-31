'use client';

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ForwardedRef,
  type ReactElement,
  type ReactNode,
} from 'react';
import { focusIsNowhere, popupIsOpen, useInert, useShown } from './alone.ts';
import { useBackButton } from './back-button.ts';
import { focusOn } from './behind.ts';
import { cx } from './cx.ts';
import { holdsText } from './holds-text.ts';
import { LightboxInPlace } from './lightbox-in-place.tsx';
import type { NativeProps } from './native-props.ts';
import { behindAttribute } from './off.ts';
import { onPage } from './page-events.ts';
import type { OpenReason } from './popup.ts';
import { useLayoutEffect } from './use-layout-effect.ts';
import { useScrollMark } from './use-scroll-mark.ts';
import { useScrollStop } from './use-scroll-stop.ts';
import { ViewerContext, type OpenViewer } from './viewer-context.ts';
import { ViewerOpening } from './viewer-opening.tsx';
import { withRef } from './with-ref.ts';

export interface ViewerPlaceProps extends NativeProps<'div'> {
  /** A line of the application below a picture that is open, for example a `Composer`. It is in the page only then. */
  foot?: ReactNode;
}

/** `viewer.css` takes covered content out of the page with `content-visibility`. Safari 17 does not have it. */
const canSkip = (): boolean => CSS.supports('content-visibility', 'hidden');
const covered = { 'data-covered': '', [behindAttribute]: '' };

/**
 * The content of a page in which a picture opens in the place of the content, and not in a window: a `Lightbox`, a `ProseImage`,
 * an `ImageStrip` or a diagram. What is beside the content stays in use. On a phone, the picture covers all.
 */
export const ViewerPlace = withRef(function ViewerPlace(
  { foot, className, children, ...rest }: ViewerPlaceProps,
  ref: ForwardedRef<HTMLDivElement>,
): ReactElement {
  useScrollMark();
  const below = useRef<HTMLDivElement>(null);
  const over = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const here = useRef(false);
  const host = useRef<HTMLElement | null>(null);
  const viewers = useRef(new Set<OpenViewer>());
  const look = useCallback(() => {
    if (here.current) setOpen(viewers.current.size > 0);
  }, []);
  // TRAP: an `Activity` that hides all of it ends this effect before the ones of the viewer, and starts it after them. So
  // the viewer is still open when the page shows again.
  useLayoutEffect(() => {
    here.current = true;
    look();
    return () => {
      here.current = false;
    };
  }, [look]);
  const give = useCallback((element: HTMLElement | null) => {
    // React takes the ref away also when it hides the page.
    if (!element && !here.current) return;
    host.current = element;
    for (const viewer of viewers.current) viewer.show(element);
  }, []);
  const place = useMemo(
    () => ({
      join: (viewer: OpenViewer) => {
        viewers.current.add(viewer);
        viewer.show(host.current);
        look();
        return () => {
          viewers.current.delete(viewer);
          look();
        };
      },
      focus: () => {
        if (below.current) focusOn(below.current);
      },
      Opening: ViewerOpening,
      Lightbox: LightboxInPlace,
    }),
    [look],
  );
  const leave = (reason: OpenReason): boolean => Array.from(viewers.current).at(-1)?.leave(reason) ?? false;
  const latest = useRef(leave);
  useLayoutEffect(() => {
    latest.current = leave;
  });
  // With `inert`, the browser gives each element of the content a new style, at the opening and at the closing.
  useInert(below, open && !canSkip());
  // Firefox gives the focus also to a box whose content it skips.
  useScrollStop(below, !open);
  useBackButton(useShown(over, open) === true, () => void latest.current('back'));
  // The focus is nowhere, for example after a press beside a control. A panel around the place hears the key later.
  useEffect(() => {
    if (!open) return undefined;
    return onPage(
      'keydown',
      (event) => {
        if (event.key !== 'Escape' || event.defaultPrevented || event.isComposing || !focusIsNowhere())
          return;
        // The viewer itself is no popup above it.
        const own = over.current?.querySelector('.nd-viewer');
        if (own && !popupIsOpen(own) && latest.current('escape')) event.preventDefault();
      },
      'first',
    );
  }, [open]);
  return (
    <ViewerContext.Provider value={place}>
      <div {...rest} ref={ref} className={cx('nd-viewer-place', className)}>
        <div ref={below} className="nd-viewer-below nd" {...(open ? covered : undefined)}>
          {children}
        </div>
        {open ? (
          // oxlint-disable-next-line jsx-a11y/no-static-element-interactions -- the X does the same as the key
          <div
            ref={over}
            className="nd-viewer-over nd"
            // Only the keys of the foot come here.
            onKeyDown={(event) => {
              if (event.key !== 'Escape' || event.defaultPrevented || event.nativeEvent.isComposing) return;
              // A menu of the foot is in a different place of the page. A field keeps the words of the person.
              const { target } = event;
              if (!(target instanceof Node) || !event.currentTarget.contains(target) || holdsText(target))
                return;
              if (!leave('escape')) return;
              event.preventDefault();
              event.stopPropagation();
            }}
          >
            <div ref={give} className="nd-viewer-host nd" />
            {foot ? <div className="nd-viewer-foot nd">{foot}</div> : null}
          </div>
        ) : null}
      </div>
    </ViewerContext.Provider>
  );
});
