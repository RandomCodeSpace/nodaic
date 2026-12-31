'use client';

import { useContext, useEffect, useRef, useState, type ReactElement, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { focusIsNowhere, isUsable } from './alone.ts';
import { useBackButton } from './back-button.ts';
import { Button, ButtonLink, IconButton } from './button.tsx';
import { CloseButton } from './close-button.tsx';
import {
  ChevronLeftIcon,
  ChevronRightIcon,
  DownloadIcon,
  ExternalIcon,
  MinusIcon,
  PlusIcon,
} from './icons.tsx';
import { finalOf, ownKeys } from './popup.ts';
import { safeHref } from './safe-href.ts';
import { say } from './say.ts';
import { onSomethingElse } from './something-else.ts';
import { Spinner } from './spinner.tsx';
import { useHidden } from './use-hidden.ts';
import { useLayoutEffect } from './use-layout-effect.ts';
import { viewerCode } from './viewer-code.ts';
import { ViewerContext, type OpeningProps } from './viewer-context.ts';
import { WaitMark } from './wait-mark.tsx';
import { titleOf } from './window-head.tsx';
import { Window } from './window.tsx';
import { useWords } from './words.tsx';

/** TRAP: a file that loads late must not need these itself. See `late-parts.test.ts`. */
const parts = {
  Button,
  ButtonLink,
  ChevronLeftIcon,
  ChevronRightIcon,
  CloseButton,
  DownloadIcon,
  ExternalIcon,
  IconButton,
  MinusIcon,
  PlusIcon,
  Spinner,
};
export type ViewerParts = typeof parts;

const isPhone = (): boolean => matchMedia('(width < 30rem)').matches;

/** Waits for the code of the viewer, and shows it in the place of the content, or over all on a phone. */
export function ViewerOpening({
  state,
  opener,
  finalFocus,
  ready = true,
  pictures,
  index = 0,
  onMove,
  ...viewed
}: OpeningProps): ReactElement | null {
  const words = useWords();
  const box = useRef<HTMLDivElement>(null);
  const { shown } = state;
  const code = viewerCode.use(shown);
  const waits = shown && !(code && ready);
  /** Safari gives no focus to a pressed picture. Then only the last place of the focus says which one it is. */
  const control = (): HTMLElement | null => {
    const final = finalOf(finalFocus);
    return (typeof final === 'object' ? final.current : null) ?? opener.current;
  };
  const latest = useRef({ state, control });
  useLayoutEffect(() => {
    latest.current = { state, control };
  });
  // The viewer takes the focus. A person who does something else now must not lose the next keys to it.
  useEffect(
    () => (waits ? onSomethingElse(() => void latest.current.state.change(false, 'other')) : undefined),
    [waits],
  );
  const lost = words.loadingFailed;
  useEffect(() => {
    if (!waits) return undefined;
    let isWaiting = true;
    const wait = async (): Promise<void> => {
      if ((await viewerCode.load()) || !isWaiting) return;
      latest.current.state.change(false, 'other');
      say(latest.current.control(), lost);
    };
    void wait();
    return () => {
      isWaiting = false;
    };
  }, [waits, lost]);
  useHidden(() => {
    if (waits) state.change(false, 'hidden');
  });
  const visible = shown && !waits;
  // A new width of the window does not take a picture out of its place.
  const [full, setFull] = useState<boolean>();
  if (visible && full === undefined) setFull(isPhone());
  if (!visible && full !== undefined) setFull(undefined);
  // The place hears the button for a viewer in it, and a window over all is not in the place.
  useBackButton(visible && full === true, () => void state.leave('back'));
  if (waits) return <WaitMark of={control} />;
  if (!visible || !code || full === undefined) return null;

  const picture = pictures?.[index];
  const viewer = (
    <code.Viewer
      {...viewed}
      parts={parts}
      words={words}
      box={box}
      titleId={titleOf(state.id)}
      picture={picture}
      original={safeHref(picture?.original)}
      download={safeHref(picture?.download)}
      several={
        pictures && pictures.length > 1 && onMove
          ? { index, count: pictures.length, move: onMove }
          : undefined
      }
      onClose={() => void state.leave('close-button')}
    />
  );
  if (full)
    return (
      <Window
        kind="lightbox"
        state={state}
        titled
        initialFocus={box}
        finalFocus={finalFocus ?? opener}
        className="nd-viewer-window nd"
      >
        {viewer}
      </Window>
    );
  return (
    <InPlace state={state} opener={opener} finalFocus={finalFocus} box={box}>
      {viewer}
    </InPlace>
  );
}

interface InPlaceProps extends Pick<OpeningProps, 'state' | 'opener' | 'finalFocus'> {
  box: { current: HTMLElement | null };
  children: ReactNode;
}

function InPlace({ state, opener, finalFocus, box, children }: InPlaceProps): ReactElement | null {
  const place = useContext(ViewerContext);
  const [host, setHost] = useState<HTMLElement | null>(null);
  const { isGone, isBack } = useHidden();
  const latest = useRef({ state, finalFocus });
  useLayoutEffect(() => {
    latest.current = { state, finalFocus };
  });
  useLayoutEffect(
    () => place?.join({ show: setHost, leave: (reason) => latest.current.state.leave(reason) }),
    [place],
  );
  useLayoutEffect(() => {
    if (host && !isBack()) box.current?.focus({ preventScroll: true });
  }, [host, box, isBack]);
  useLayoutEffect(
    () => () => {
      // Now the content is still out of use.
      queueMicrotask(() => {
        const final = finalOf(latest.current.finalFocus);
        if (!isGone() || final === false || !focusIsNowhere()) return;
        const wanted = typeof final === 'function' ? final() : final?.current;
        const control = [wanted, opener.current].find(isUsable);
        if (control) control.focus({ preventScroll: true });
        // For example the message with the picture is gone.
        else place?.focus();
      });
    },
    [opener, isGone, place],
  );
  return host
    ? createPortal(
        // oxlint-disable-next-line jsx-a11y/no-noninteractive-element-interactions -- the X does the same as the key
        <div
          // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- a `dialog` of the browser would be above the sidebar
          role="dialog"
          id={state.id}
          aria-labelledby={titleOf(state.id)}
          className="nd-viewer-room nd"
          // TRAP: for React, it is in the part that opened it, for example in a list with keys of its own.
          onKeyDown={ownKeys((event) => {
            if (event.key !== 'Escape' || event.defaultPrevented || event.nativeEvent.isComposing) return;
            if (state.leave('escape')) event.preventDefault();
          })}
        >
          {children}
        </div>,
        host,
      )
    : null;
}
