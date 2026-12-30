'use client';

import {
  useMemo,
  useRef,
  useState,
  type FocusEvent,
  type ForwardedRef,
  type ReactElement,
  type ReactNode,
} from 'react';
import { cx } from './cx.ts';
import type { NativeProps } from './native-props.ts';
import { drawLinks, gutterOf, planLinks, type Drawing, type RowLinkTone } from './row-links-plan.ts';
import { useJoinedRef } from './use-joined-ref.ts';
import { useLayoutEffect } from './use-layout-effect.ts';
import { withRef } from './with-ref.ts';

export type { RowLinkTone } from './row-links-plan.ts';

export interface RowLink<Key extends string | number = string | number> {
  /** The key of the row where the line starts. */
  from: Key;
  /** The key of the row with the arrow. */
  to: Key;
  /** The color of the line. Say its meaning in the row too. */
  tone?: RowLinkTone;
}

export interface RowLinksProps<Key extends string | number = string | number> extends NativeProps<'div'> {
  /** The keys of the rows, in their order. */
  rows: readonly Key[];
  /** A link to a row that is not there does nothing. */
  links: readonly RowLink<NoInfer<Key>>[];
  /** `false` is for rows with a round mark of their own: a line then starts at the row, and not at a second ring. */
  rings?: boolean;
  /** The list. Each row has its key in `data-row`. Other elements can be between the rows. */
  children: ReactNode;
}

/** One observer for all lists of a page. A list and its rows know what to draw again. */
let observer: ResizeObserver | undefined;
const updates = new WeakMap<Element, () => void>();

function watch(): ResizeObserver {
  observer ??= new ResizeObserver((entries) => {
    // More rows of one list are one drawing.
    for (const update of new Set(entries.map(({ target }) => updates.get(target)))) update?.();
  });
  return observer;
}

/** The rows of this list, and not of a list in a row. */
function rowsIn(root: Element): Map<string, Element> {
  const found = new Map<string, Element>();
  for (const row of root.querySelectorAll('[data-row]')) {
    const key = row.getAttribute('data-row') ?? '';
    if (!found.has(key) && row.parentElement?.closest('.nd-row-links') === root) found.set(key, row);
  }
  return found;
}

/** The middle of the first line of a row. A mark before the text can have a different line. */
function middleOf(row: Element): number | undefined {
  const box = row.getBoundingClientRect();
  if (box.height === 0) return undefined;
  const range = document.createRange();
  const texts = document.createTreeWalker(row.querySelector('.nd-list-title') ?? row, NodeFilter.SHOW_TEXT);
  while (texts.nextNode()) {
    range.selectNodeContents(texts.currentNode);
    const [line] = range.getClientRects();
    // A hidden text for a screen reader is one pixel.
    if (line && line.width > 1 && line.height > 1) return line.top + line.height / 2;
  }
  return box.top + Math.min(box.height, 32) / 2;
}

interface Places {
  readonly middles: readonly (number | undefined)[];
  /** The size of one unit of the drawing */
  readonly unit: number;
}

const nowhere: Places = { middles: [], unit: 1 };

function isSame(a: Places, b: Places): boolean {
  return (
    a.unit === b.unit &&
    a.middles.length === b.middles.length &&
    a.middles.every((middle, index) => middle === b.middles[index])
  );
}

function Lines({ drawings, strong }: { drawings: readonly Drawing[]; strong?: boolean }): ReactElement {
  return (
    <g className="nd-row-links-layer nd" data-strong={strong ? '' : undefined}>
      {drawings.map(({ tone, curve, metro, arrows, rings }) => (
        <g key={tone} className="nd-row-links-tone nd" data-tone={tone}>
          <path className="nd-row-links-curve nd" d={curve} />
          <path className="nd-row-links-metro nd" d={metro} />
          <path className="nd-row-links-ring nd" d={rings} />
          <path className="nd-row-links-arrow nd" d={arrows} />
        </g>
      ))}
    </g>
  );
}

/** The row with this element, as its place in `rows`. */
function rowAt(target: EventTarget, root: Element, places: ReadonlyMap<string, number>): number | undefined {
  let row = target instanceof Element ? target.closest('[data-row]') : null;
  while (row && root.contains(row)) {
    const place = places.get(row.getAttribute('data-row') ?? '');
    if (place !== undefined) return place;
    row = row.parentElement?.closest('[data-row]') ?? null;
  }
  return undefined;
}

/**
 * Lines beside a list that say which row belongs to which other row, for example which task waits for which one. The
 * drawing is only for the eyes, so each row must say it in words too.
 */
export const RowLinks = withRef(function RowLinks<const Key extends string | number>(
  {
    rows,
    links,
    rings = true,
    className,
    children,
    onPointerOver,
    onPointerLeave,
    onPointerUp,
    onFocus,
    onBlur,
    ...rest
  }: RowLinksProps<Key>,
  ref: ForwardedRef<HTMLDivElement>,
): ReactElement {
  const root = useRef<HTMLDivElement>(null);
  const joined = useJoinedRef(root, ref);
  const svg = useRef<SVGSVGElement>(null);

  // An application often makes both lists again in each render, and their content is the same.
  const content = JSON.stringify([rows, links.map(({ from, to, tone }) => [from, to, tone])]);
  // oxlint-disable-next-line react/exhaustive-deps -- `content` is both of them
  const plan = useMemo(() => planLinks(rows, links), [content]);

  const [places, setPlaces] = useState(nowhere);
  useLayoutEffect(() => {
    const element = root.current;
    if (!element || plan.links.length === 0) return undefined;
    const watched = new Set<Element>();
    const sizes = watch();
    const observe = (one: Element): void => {
      if (watched.has(one)) return;
      watched.add(one);
      updates.set(one, update);
      sizes.observe(one);
    };
    // All reads are here, and React writes after them.
    function update(): void {
      const box = svg.current?.getBoundingClientRect();
      if (!element || !box || box.width === 0) return;
      const found = rowsIn(element);
      const middles = Array.from<number | undefined>({ length: plan.rows });
      for (const [key, index] of plan.order) {
        const row = plan.ofRow.has(index) ? found.get(key) : undefined;
        const middle = row && middleOf(row);
        if (middle !== undefined) middles[index] = middle - box.top;
      }
      const next = { middles, unit: box.width / gutterOf(plan.lanes) };
      setPlaces((old) => (isSame(old, next) ? old : next));
      for (const [key, row] of found) if (plan.order.has(key)) observe(row);
      for (const row of watched)
        if (row !== element && !row.isConnected) {
          watched.delete(row);
          sizes.unobserve(row);
        }
    }
    update();
    observe(element);
    return () => {
      for (const one of watched) sizes.unobserve(one);
    };
  }, [plan]);

  const [pointed, setPointed] = useState<number>();
  const [focused, setFocused] = useState<number>();
  const active = [pointed, focused].find((row) => row !== undefined && plan.ofRow.has(row));
  const all = useMemo(
    () => <Lines drawings={drawLinks(plan, plan.links, places.middles, places.unit, false, rings)} />,
    [plan, places, rings],
  );
  const own = active === undefined ? undefined : plan.ofRow.get(active);

  return (
    <div
      {...rest}
      ref={joined}
      className={cx('nd-row-links', className)}
      data-lanes={plan.lanes || undefined}
      onPointerOver={(event) => {
        onPointerOver?.(event);
        if (event.pointerType !== 'touch') setPointed(rowAt(event.target, event.currentTarget, plan.order));
      }}
      onPointerLeave={(event) => {
        onPointerLeave?.(event);
        if (event.pointerType !== 'touch') setPointed(undefined);
      }}
      // A finger has no hover. A tap shows the lines of a row, and a second one all lines.
      onPointerUp={(event) => {
        onPointerUp?.(event);
        if (event.pointerType !== 'touch') return;
        const row = rowAt(event.target, event.currentTarget, plan.order);
        setPointed((old) => (old === row ? undefined : row));
      }}
      onFocus={(event: FocusEvent<HTMLDivElement>) => {
        onFocus?.(event);
        // After a press with the mouse, the pointer shows the row.
        setFocused(
          event.target.matches(':focus-visible')
            ? rowAt(event.target, event.currentTarget, plan.order)
            : undefined,
        );
      }}
      onBlur={(event: FocusEvent<HTMLDivElement>) => {
        onBlur?.(event);
        setFocused(undefined);
      }}
    >
      {children}
      {plan.lanes === 0 ? null : (
        <svg
          ref={svg}
          className="nd-row-links-lines nd"
          data-quiet={own ? '' : undefined}
          aria-hidden="true"
          focusable="false"
        >
          {all}
          {own ? (
            <Lines strong drawings={drawLinks(plan, own, places.middles, places.unit, true, rings)} />
          ) : null}
        </svg>
      )}
    </div>
  );
});
