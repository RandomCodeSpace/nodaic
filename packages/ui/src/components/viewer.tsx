import { useRef, useState, type KeyboardEvent, type ReactElement, type RefObject } from 'react';
import type { LightboxImage } from './lightbox.tsx';
import { useLayoutEffect } from './use-layout-effect.ts';
import type { Viewed } from './viewer-context.ts';
import type { ViewerParts } from './viewer-opening.tsx';
import type { BaseWords } from './words.tsx';
import { useZoom } from './zoom.ts';

const steps: Partial<Record<string, readonly [number, number]>> = {
  ArrowLeft: [80, 0],
  ArrowRight: [-80, 0],
  ArrowUp: [0, 80],
  ArrowDown: [0, -80],
};

interface ViewerProps extends Viewed {
  parts: ViewerParts;
  words: BaseWords;
  box: RefObject<HTMLDivElement | null>;
  titleId: string;
  picture: LightboxImage | undefined;
  /** Safe addresses */
  original: string | undefined;
  download: string | undefined;
  several: { index: number; count: number; move: (delta: number) => void } | undefined;
  onClose: () => void;
}

/** A picture or a drawing with its head. The place around it decides where it stands. */
export function Viewer({
  parts,
  words,
  box,
  titleId,
  title,
  facts,
  label,
  size: drawn,
  children,
  picture,
  original,
  download,
  several,
  onClose,
}: ViewerProps): ReactElement {
  const { Button, ButtonLink, IconButton, Spinner } = parts;
  const paper = useRef<HTMLDivElement>(null);
  const percent = useRef<HTMLSpanElement>(null);
  const key = picture ? `${String(several?.index ?? 0)} ${picture.src}` : '';
  const [state, setState] = useState<{
    key: string;
    size?: Viewed['size'];
    failed?: boolean;
    attempt: number;
  }>({
    key,
    attempt: 0,
  });
  if (state.key !== key) setState({ key, attempt: 0 });
  const size = drawn ?? state.size;
  const zoom = useZoom({
    box,
    paper,
    size,
    space: 16,
    // A drawing has letters, which become too large. A small picture does not become a surface of squares.
    largest: drawn ? 1.5 : 2,
    onZoom: (now) => {
      const text = `${String(now)}%`;
      // A drag keeps the zoom. A new text would ask for a layout at each step.
      if (percent.current && percent.current.textContent !== text) percent.current.textContent = text;
    },
  });

  // The number of the last picture says nothing about the next one.
  useLayoutEffect(() => {
    if (!size) percent.current?.replaceChildren();
  }, [size]);

  const move = (delta: number): void => {
    // "Try again" goes away with the picture that failed.
    if (document.activeElement?.closest('.nd-viewer-state')) box.current?.focus({ preventScroll: true });
    several?.move(delta);
  };
  const onKeyDown = (event: KeyboardEvent<HTMLElement>): void => {
    if (event.ctrlKey || event.metaKey || event.altKey || event.defaultPrevented) return;
    const step = steps[event.key];
    const inBox = event.target === box.current;
    if (step) {
      if (several && step[0] !== 0 && (!inBox || zoom.isAll())) {
        const rtl = getComputedStyle(event.currentTarget).direction === 'rtl';
        move((event.key === 'ArrowRight') === rtl ? -1 : 1);
      } else if (inBox) zoom.move(...step);
      else return;
    } else if (event.key === '+' || event.key === '=') zoom.by(1.25);
    else if (event.key === '-') zoom.by(0.8);
    else if (event.key === '0') zoom.fit();
    else return;
    event.preventDefault();
  };

  const pixels = !drawn && size ? `${String(size.width)} × ${String(size.height)}` : '';
  const quiet = { variant: 'quiet', tone: 'neutral' } as const;
  // While the next picture loads, a button that a person pressed keeps the focus, or the keys would be for the page.
  const zooms = { ...quiet, 'aria-disabled': !size } as const;
  return (
    // oxlint-disable-next-line jsx-a11y/no-static-element-interactions -- the keys do the same as the buttons in it
    <div className="nd-viewer nd" onKeyDown={onKeyDown}>
      <div className="nd-viewer-head nd">
        <div className="nd-viewer-name nd">
          <h2 id={titleId} className="nd-viewer-title nd" title={title}>
            {title}
          </h2>
          <span className="nd-viewer-facts nd">{[pixels, facts].filter(Boolean).join(', ')}</span>
        </div>
        <div className="nd-viewer-tools nd">
          {several ? (
            <div className="nd-viewer-several nd">
              <IconButton {...quiet} label={words.previous} onClick={() => move(-1)}>
                <parts.ChevronLeftIcon className="nd-viewer-arrow nd" />
              </IconButton>
              <span className="nd-viewer-number nd" aria-hidden="true">
                {words.slidePosition(several.index + 1, several.count)}
              </span>
              <span className="nd-hidden nd" aria-live="polite">
                {`${words.slidePosition(several.index + 1, several.count)}, ${label}`}
              </span>
              <IconButton {...quiet} label={words.next} onClick={() => move(1)}>
                <parts.ChevronRightIcon className="nd-viewer-arrow nd" />
              </IconButton>
            </div>
          ) : null}
          <div className="nd-viewer-zoom nd">
            <IconButton {...zooms} label={words.zoomOut} onClick={() => zoom.by(0.8)}>
              <parts.MinusIcon />
            </IconButton>
            <Button
              {...zooms}
              className="nd-viewer-percent nd"
              title={words.actualSize}
              onClick={zoom.actual}
            >
              {/* TRAP: `onZoom` writes the number, so React must have no text of its own here. */}
              <span ref={percent} className="nd-part nd" />
            </Button>
            <IconButton {...zooms} label={words.zoomIn} onClick={() => zoom.by(1.25)}>
              <parts.PlusIcon />
            </IconButton>
            <Button {...zooms} onClick={zoom.fit}>
              {words.fit}
            </Button>
            {original === undefined ? null : (
              <ButtonLink variant="quiet" href={original} target="_blank" title={words.openOriginal}>
                <parts.ExternalIcon className="nd-viewer-sign nd" />
                <span className="nd-viewer-word nd">{words.openOriginal}</span>
              </ButtonLink>
            )}
            {download === undefined ? null : (
              <ButtonLink
                variant="quiet"
                href={download}
                download={picture?.fileName ?? ''}
                title={words.download}
              >
                <parts.DownloadIcon className="nd-viewer-sign nd" />
                <span className="nd-viewer-word nd">{words.download}</span>
              </ButtonLink>
            )}
          </div>
        </div>
        <parts.CloseButton onClick={onClose} />
      </div>
      <div
        ref={box}
        className="nd-viewer-box nd"
        // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- a `fieldset` is for form controls
        role="group"
        aria-label={label}
        aria-busy={(!size && !state.failed) || undefined}
        // oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- the arrow keys move the drawing
        tabIndex={0}
      >
        <div ref={paper} className="nd-viewer-paper nd" data-there={size ? '' : undefined}>
          {picture && !state.failed ? (
            <img
              key={`${key} ${String(state.attempt)}`}
              className="nd-part nd"
              crossOrigin={picture.crossOrigin}
              referrerPolicy={picture.referrerPolicy}
              srcSet={picture.srcSet}
              src={picture.src}
              // The box around it has the name.
              alt=""
              width={size?.width}
              height={size?.height}
              draggable={false}
              onLoad={({ currentTarget: { naturalWidth, naturalHeight } }) => {
                // A drawing without a size of its own has none in Firefox.
                const own = { width: naturalWidth || 300, height: naturalHeight || 150 };
                setState((last) => ({ ...last, size: own }));
              }}
              onError={() => setState((last) => ({ ...last, failed: true }))}
            />
          ) : (
            children
          )}
        </div>
        {size ? null : (
          <div className="nd-viewer-state nd">
            {state.failed ? (
              <>
                <p className="nd-part nd" role="alert">
                  {words.imageFailed(label)}
                </p>
                <Button
                  onClick={() => {
                    setState({ key, attempt: state.attempt + 1 });
                    box.current?.focus({ preventScroll: true });
                  }}
                >
                  {words.tryAgain}
                </Button>
              </>
            ) : (
              <Spinner late size="large" label={words.loading} />
            )}
          </div>
        )}
      </div>
    </div>
  );
}
