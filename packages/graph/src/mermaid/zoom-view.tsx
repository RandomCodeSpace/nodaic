import { MinusIcon, PlusIcon } from '@nodaic/ui';
import { useZoom } from '@nodaic/ui/internal';
import { useRef, type KeyboardEvent, type ReactElement, type ReactNode } from 'react';
import type { GraphSize } from '../types.ts';
import type { GraphWords } from '../words.ts';

const steps: Partial<Record<string, readonly [number, number]>> = {
  ArrowLeft: [80, 0],
  ArrowRight: [-80, 0],
  ArrowUp: [0, 80],
  ArrowDown: [0, -80],
};

interface ZoomViewProps {
  size: GraphSize;
  label: string;
  words: GraphWords;
  children: ReactNode;
}

/** A drawing that fills its place. The mouse, the keys and two fingers zoom and move it. */
export function ZoomView({ size, label, words, children }: ZoomViewProps): ReactElement {
  const box = useRef<HTMLDivElement>(null);
  const paper = useRef<HTMLDivElement>(null);
  const percent = useRef<HTMLButtonElement>(null);
  const zoom = useZoom({
    box,
    paper,
    size,
    space: 0,
    largest: 1.5,
    onZoom: (now) => {
      if (percent.current) percent.current.textContent = `${String(now)}%`;
    },
  });

  const onKeyDown = (event: KeyboardEvent): void => {
    if (event.ctrlKey || event.metaKey || event.altKey || event.target !== box.current) return;
    const step = steps[event.key];
    if (step) zoom.move(...step);
    else if (event.key === '+' || event.key === '=') zoom.by(1.25);
    else if (event.key === '-') zoom.by(0.8);
    else if (event.key === '0') zoom.fit();
    else return;
    event.preventDefault();
  };

  return (
    <div className="nd-zoom-view nd">
      {/* oxlint-disable-next-line jsx-a11y/no-noninteractive-element-interactions -- the arrow keys move the drawing */}
      <div
        ref={box}
        className="nd-zoom-box nd"
        // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- a `fieldset` is for form controls
        role="group"
        aria-label={label}
        // oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- the arrow keys move the drawing
        tabIndex={0}
        onKeyDown={onKeyDown}
      >
        <div ref={paper} className="nd-zoom-paper nd">
          {children}
        </div>
      </div>
      <div
        className="nd-graph-controls nd"
        // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- a `fieldset` is for form controls
        role="group"
        aria-label={words.controls}
      >
        <button type="button" aria-label={words.zoomOut} title={words.zoomOut} onClick={() => zoom.by(0.8)}>
          <MinusIcon />
        </button>
        <button
          ref={percent}
          type="button"
          className="nd-graph-percent nd"
          title={words.actualSize}
          onClick={zoom.actual}
        >
          100%
        </button>
        <button type="button" aria-label={words.zoomIn} title={words.zoomIn} onClick={() => zoom.by(1.25)}>
          <PlusIcon />
        </button>
        <button type="button" onClick={zoom.fit}>
          {words.fit}
        </button>
      </div>
    </div>
  );
}
