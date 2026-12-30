import { MinusIcon, PlusIcon } from '@nodaic/ui';
import { useLayoutEffect } from '@nodaic/ui/internal';
import { useCallback, useEffect, useRef, type KeyboardEvent, type ReactElement, type ReactNode } from 'react';
import type { GraphSize } from '../types.ts';
import type { GraphWords } from '../words.ts';

interface View {
  x: number;
  y: number;
  k: number;
}
interface Point {
  x: number;
  y: number;
}

const [least, most] = [0.1, 4];
const clamp = (k: number): number => Math.min(most, Math.max(least, k));

const steps: Partial<Record<string, readonly [number, number]>> = {
  ArrowLeft: [80, 0],
  ArrowRight: [-80, 0],
  ArrowUp: [0, 80],
  ArrowDown: [0, -80],
};

/**
 * Half of the drawing stays in the window to each side, so a quarter of it is always there. If the drawing is larger than the
 * window, it covers a half of the window to each side.
 */
const kept = (at: number, size: number, room: number): number => {
  const half = Math.min(size, room) / 2;
  return Math.min(room - half, Math.max(half - size, at));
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
  const view = useRef<View>({ x: 0, y: 0, k: 1 });
  const touched = useRef(false);
  const { width, height } = size;

  const show = useCallback(
    (wanted: View) => {
      const element = box.current;
      if (!element) return;
      const { k } = wanted;
      const x = kept(wanted.x, width * k, element.clientWidth);
      const y = kept(wanted.y, height * k, element.clientHeight);
      view.current = { x, y, k };
      if (paper.current)
        paper.current.style.transform = `translate(${String(x)}px, ${String(y)}px) scale(${String(k)})`;
      if (percent.current) percent.current.textContent = `${String(Math.round(k * 100))}%`;
    },
    [width, height],
  );
  const fit = useCallback(() => {
    const element = box.current;
    if (!element) return;
    const k = clamp(Math.min(1.5, element.clientWidth / width, element.clientHeight / height));
    show({ k, x: (element.clientWidth - width * k) / 2, y: (element.clientHeight - height * k) / 2 });
  }, [show, width, height]);
  /** The point stays where it is. */
  const zoom = useCallback(
    (factor: number, at?: Point) => {
      const element = box.current;
      if (!element) return;
      const { x, y, k } = view.current;
      const point = at ?? { x: element.clientWidth / 2, y: element.clientHeight / 2 };
      const next = clamp(k * factor);
      touched.current = true;
      show({ k: next, x: point.x - ((point.x - x) * next) / k, y: point.y - ((point.y - y) * next) / k });
    },
    [show],
  );
  const move = useCallback(
    (dx: number, dy: number) => {
      const { x, y, k } = view.current;
      touched.current = true;
      show({ k, x: x + dx, y: y + dy });
    },
    [show],
  );

  useLayoutEffect(() => {
    const element = box.current;
    if (!element) return undefined;
    fit();
    const observer = new ResizeObserver(() => {
      if (touched.current) show(view.current);
      else fit();
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, [fit, show]);

  useEffect(() => {
    const element = box.current;
    if (!element) return undefined;
    const placeOf = ({ clientX, clientY }: { clientX: number; clientY: number }): Point => {
      const { left, top } = element.getBoundingClientRect();
      return { x: clientX - left, y: clientY - top };
    };
    /** All of the drawing is visible, so a wheel has nothing to show. */
    const isAll = (): boolean => {
      const { x, y, k } = view.current;
      const { clientWidth, clientHeight } = element;
      return x >= -1 && y >= -1 && x + width * k <= clientWidth + 1 && y + height * k <= clientHeight + 1;
    };
    /** The fingers, or the mouse with its button */
    const down = new Map<number, Point>();
    const wheel = (event: WheelEvent): void => {
      event.preventDefault();
      const unit = event.deltaMode === 1 ? 24 : 1;
      if (event.ctrlKey || event.metaKey) zoom(2 ** (-event.deltaY * unit * 0.004), placeOf(event));
      else if (!isAll()) move(-event.deltaX * unit, -event.deltaY * unit);
    };
    const start = (event: PointerEvent): void => {
      if (event.button !== 0 || down.size >= 2) return;
      if (event.target instanceof Element && event.target.closest('a')) return;
      down.set(event.pointerId, placeOf(event));
      element.setPointerCapture(event.pointerId);
      element.toggleAttribute('data-moving', true);
    };
    const drag = (event: PointerEvent): void => {
      const old = down.get(event.pointerId);
      if (!old) return;
      const now = placeOf(event);
      const [other] = [...down].filter(([id]) => id !== event.pointerId).map(([, point]) => point);
      down.set(event.pointerId, now);
      if (!other) {
        move(now.x - old.x, now.y - old.y);
        return;
      }
      const far = (a: Point): number => Math.hypot(a.x - other.x, a.y - other.y) || 1;
      zoom(far(now) / far(old), { x: (now.x + other.x) / 2, y: (now.y + other.y) / 2 });
      move((now.x - old.x) / 2, (now.y - old.y) / 2);
    };
    const end = (event: PointerEvent): void => {
      down.delete(event.pointerId);
      if (down.size === 0) element.removeAttribute('data-moving');
    };
    const controller = new AbortController();
    const { signal } = controller;
    element.addEventListener('wheel', wheel, { passive: false, signal });
    element.addEventListener('pointerdown', start, { signal });
    element.addEventListener('pointermove', drag, { signal });
    element.addEventListener('pointerup', end, { signal });
    element.addEventListener('pointercancel', end, { signal });
    return () => controller.abort();
  }, [zoom, move, width, height]);

  const onKeyDown = (event: KeyboardEvent): void => {
    if (event.ctrlKey || event.metaKey || event.altKey || event.target !== box.current) return;
    const step = steps[event.key];
    if (step) move(...step);
    else if (event.key === '+' || event.key === '=') zoom(1.25);
    else if (event.key === '-') zoom(0.8);
    else if (event.key === '0') {
      touched.current = false;
      fit();
    } else return;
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
        <button type="button" aria-label={words.zoomOut} title={words.zoomOut} onClick={() => zoom(0.8)}>
          <MinusIcon />
        </button>
        <button
          ref={percent}
          type="button"
          className="nd-graph-percent nd"
          title={words.actualSize}
          onClick={() => zoom(1 / view.current.k)}
        >
          100%
        </button>
        <button type="button" aria-label={words.zoomIn} title={words.zoomIn} onClick={() => zoom(1.25)}>
          <PlusIcon />
        </button>
        <button
          type="button"
          onClick={() => {
            touched.current = false;
            fit();
          }}
        >
          {words.fit}
        </button>
      </div>
    </div>
  );
}
