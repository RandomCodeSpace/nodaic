import { useCallback, useEffect, useRef, type RefObject } from 'react';
import { useLayoutEffect } from './use-layout-effect.ts';

interface Size {
  width: number;
  height: number;
}
interface Point {
  x: number;
  y: number;
}
interface View extends Point {
  k: number;
}

const [least, most] = [0.1, 4];

/**
 * Half of the drawing stays in the window to each side, so a quarter of it is always there. If the drawing is larger than the
 * window, it covers a half of the window to each side.
 */
const kept = (at: number, size: number, room: number): number => {
  const half = Math.min(size, room) / 2;
  return Math.min(room - half, Math.max(half - size, at));
};

interface ZoomOptions {
  box: RefObject<HTMLElement | null>;
  /** The element of the drawing. It has the size of the drawing. */
  paper: RefObject<HTMLElement | null>;
  /** Without it, there is nothing to zoom. */
  size: Size | undefined;
  /** The space around the complete drawing, in pixels. */
  space: number;
  /** The largest zoom that "Fit" makes. */
  largest: number;
  onZoom: (percent: number) => void;
}

export interface Zoom {
  /** Zooms at the middle of the box. */
  by: (factor: number) => void;
  move: (dx: number, dy: number) => void;
  fit: () => void;
  actual: () => void;
  /** All of the drawing is in view. */
  isAll: () => boolean;
}

/** Zooms and moves a drawing in its box with the wheel, the mouse and two fingers. */
export function useZoom({ box, paper, size, space, largest, onZoom }: ZoomOptions): Zoom {
  const view = useRef<View>({ x: 0, y: 0, k: 1 });
  const touched = useRef(false);
  const width = size?.width ?? 0;
  const height = size?.height ?? 0;
  /** The size of the box. The observer knows it, so a drag never asks the browser for a layout. */
  const room = useRef({ width: 0, height: 0 });
  const tell = useRef(onZoom);
  useLayoutEffect(() => {
    tell.current = onZoom;
  });

  const show = useCallback(
    (wanted: View) => {
      if (!paper.current || width === 0 || height === 0) return;
      const { k } = wanted;
      const x = kept(wanted.x, width * k, room.current.width);
      const y = kept(wanted.y, height * k, room.current.height);
      view.current = { x, y, k };
      paper.current.style.setProperty(
        'transform',
        `translate(${String(x)}px, ${String(y)}px) scale(${String(k)})`,
      );
      tell.current(Math.round(k * 100));
    },
    [paper, width, height],
  );
  /** The zoom that shows all of it. A very large picture needs less than the normal least one. */
  const fitted = useCallback(() => {
    if (width === 0 || height === 0) return 1;
    const [wide, high] = [room.current.width - 2 * space, room.current.height - 2 * space];
    return Math.max(0.001, Math.min(largest, wide / width, high / height));
  }, [width, height, space, largest]);
  const fit = useCallback(() => {
    touched.current = false;
    const k = fitted();
    show({ k, x: (room.current.width - width * k) / 2, y: (room.current.height - height * k) / 2 });
  }, [fitted, show, width, height]);
  /** The point stays where it is. */
  const zoom = useCallback(
    (factor: number, at?: Point) => {
      // The next picture is not there yet, and it starts with "Fit".
      if (width === 0) return;
      const { x, y, k } = view.current;
      const point = at ?? { x: room.current.width / 2, y: room.current.height / 2 };
      const next = Math.min(most, Math.max(Math.min(least, fitted()), k * factor));
      touched.current = true;
      show({ k: next, x: point.x - ((point.x - x) * next) / k, y: point.y - ((point.y - y) * next) / k });
    },
    [fitted, show, width],
  );
  const move = useCallback(
    (dx: number, dy: number) => {
      if (width === 0) return;
      const { x, y, k } = view.current;
      touched.current = true;
      show({ k, x: x + dx, y: y + dy });
    },
    [show, width],
  );
  const isAll = useCallback(() => {
    const { x, y, k } = view.current;
    return (
      x >= -1 &&
      y >= -1 &&
      x + width * k <= room.current.width + 1 &&
      y + height * k <= room.current.height + 1
    );
  }, [width, height]);

  // The first message comes after the layout of the first picture and before the picture, so nothing here asks for a layout.
  useLayoutEffect(() => {
    const element = box.current;
    if (!element) return undefined;
    // The next picture starts with "Fit". A part that was hidden and shows again keeps what the person chose.
    if (width === 0) {
      touched.current = false;
      return undefined;
    }
    const sizes = new ResizeObserver(() => {
      room.current = { width: element.clientWidth, height: element.clientHeight };
      if (touched.current) show(view.current);
      else fit();
    });
    sizes.observe(element);
    return () => sizes.disconnect();
  }, [box, fit, show, width]);

  useEffect(() => {
    const element = box.current;
    if (!element) return undefined;
    /** The corner of the box at the last press or step of the wheel. It does not move in a drag. */
    let corner: Point = { x: 0, y: 0 };
    const look = (): void => {
      const { left, top } = element.getBoundingClientRect();
      corner = { x: left, y: top };
    };
    const placeOf = ({ clientX, clientY }: { clientX: number; clientY: number }): Point => ({
      x: clientX - corner.x,
      y: clientY - corner.y,
    });
    /** The fingers, or the mouse with its button */
    const down = new Map<number, Point>();
    const wheel = (event: WheelEvent): void => {
      event.preventDefault();
      const unit = event.deltaMode === 1 ? 24 : 1;
      if (event.ctrlKey || event.metaKey) {
        look();
        zoom(2 ** (-event.deltaY * unit * 0.004), placeOf(event));
      }
      // All of it is in view, so a wheel has nothing to show.
      else if (!isAll()) move(-event.deltaX * unit, -event.deltaY * unit);
    };
    const start = (event: PointerEvent): void => {
      if (event.button !== 0 || down.size >= 2) return;
      if (event.target instanceof Element && event.target.closest('a, button')) return;
      if (down.size === 0) look();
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
  }, [box, zoom, move, isAll]);

  return { by: zoom, move, fit, actual: () => zoom(1 / view.current.k), isAll };
}
