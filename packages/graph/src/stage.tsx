'use client';

// The picture of a graph before its live part starts. It has the same view as the live graph, so nothing moves when they
// change places.
import { useLayoutEffect, useStarted } from '@nodaic/ui/internal';
import { useEffect, useRef, type ReactElement, type ReactNode, type RefObject } from 'react';
import { barOf, hasMouse } from './bar.ts';
import { cutSides, firstView, nearly, readable, type Box } from './geometry.ts';
import { watchQuiet, watchStand, type Stand } from './near.ts';
import { Drawing, type Measured } from './picture.tsx';
import type { GraphNode } from './types.ts';

/** A press that moves more than this is a drag. */
const still = 4;

export interface StageProps<Node extends GraphNode> {
  label: string;
  nodes: readonly Node[];
  places: Measured;
  selected: ReadonlySet<string>;
  renderNode?: ((node: Node) => ReactNode) | undefined;
  embedded: boolean;
  controls: boolean;
  /** The word on the button of the live graph that shows all of it. Its bar must have a place in the first view. */
  fitWord: string;
  /** The person can see the graph, or wants to use it. */
  onStart: () => void;
  /** Loads the code for the live graph. */
  onNear: () => void;
  onSelect: (ids: readonly string[]) => void;
  handRef: RefObject<Hand>;
}

/** What the person does on the picture. The live graph goes on with it. */
export interface Hand {
  /** The picture stays until a press ends, or its click would be lost. */
  isHeld: boolean;
  /** The last press was with a finger. */
  isFinger?: boolean;
  /** Runs before the picture goes away, and gives what to do when the live graph shows. */
  pass: () => (live: Element) => void;
}
export const noHand = (): Hand => ({ isHeld: false, pass: () => () => undefined });

const turned = ({ x, width, ...rest }: Box): Box => ({ ...rest, x: -x - width, width });

/**
 * Gives the drawing the view of the live graph. Until the size is known, the CSS places it. It asks the browser nothing: some
 * graphs of a page draw together, and each question after a change would be a complete layout.
 */
function place(
  stage: HTMLElement,
  { bounds, boxes }: Measured,
  { rtl, rem, ...size }: Stand,
  { embedded, controls, fitWord }: Pick<StageProps<GraphNode>, 'embedded' | 'controls' | 'fitWord'>,
): void {
  const drawing = stage.querySelector<SVGSVGElement>('.nd-graph-drawing');
  if (!drawing || size.width === 0) return;
  // The live graph has all places turned around. The picture turns at the end, with the CSS.
  const all = rtl ? turned(bounds) : bounds;
  const places = boxes.filter((one) => one !== undefined);
  const { view } = firstView(all, rtl ? places.map(turned) : places, size, {
    rtl,
    embedded,
    controls,
    bar: embedded && controls && hasMouse() ? barOf(fitWord, rem) : undefined,
  });
  const { x, y, k } = view;
  const left = rtl ? (x - size.width) / k : -x / k;
  stage.toggleAttribute('data-placed', true);
  drawing.setAttribute('width', String(size.width));
  drawing.setAttribute('height', String(size.height));
  drawing.setAttribute('viewBox', [left, -y / k, size.width / k, size.height / k].join(' '));
  const cut = embedded ? cutSides(all, view, size) : undefined;
  const sides = rtl ? cut?.replace(/left|right/g, (side) => (side === 'left' ? 'right' : 'left')) : cut;
  if (sides === undefined) drawing.removeAttribute('data-cut');
  else drawing.dataset['cut'] = sides;
}

/** The last thing at a point lies above the others. */
const at = <Found extends Element>(all: Iterable<Found>, { clientX: x, clientY: y }: MousePoint) =>
  [...all].findLast((one) => {
    const { left, right, top, bottom } = one.getBoundingClientRect();
    return x >= left && x <= right && y >= top && y <= bottom;
  });
type MousePoint = Pick<MouseEvent, 'clientX' | 'clientY'>;

/** The click of a finger comes later than the end of its press, in milliseconds. */
const late = 300;

const focusable = 'a[href], button, input, select, textarea, [tabindex]:not([tabindex="-1"])';

export function Stage<Node extends GraphNode>({
  label,
  nodes,
  places,
  selected,
  renderNode,
  embedded,
  controls,
  fitWord,
  onStart,
  onNear,
  onSelect,
  handRef,
}: StageProps<Node>): ReactElement {
  const box = useRef<HTMLDivElement>(null);
  // HTML without a script has nothing to start, so it has no stop of the Tab key.
  const isThere = useStarted();
  const stand = useRef<Stand | null>(null);
  const latest = useRef({ nodes, places, embedded, controls, fitWord, onStart, onNear });
  useLayoutEffect(() => {
    latest.current = { nodes, places, embedded, controls, fitWord, onStart, onNear };
    if (box.current && stand.current) place(box.current, places, stand.current, latest.current);
  });
  // Before the first picture, so this is no `useEffect`.
  useLayoutEffect(() => {
    const stage = box.current;
    const graph = stage?.parentElement;
    if (!stage || !graph) return undefined;
    return watchStand(graph, (now) => {
      stand.current = now;
      const { current } = latest;
      place(stage, current.places, now, current);
    });
  }, []);

  useEffect(() => {
    const stage = box.current;
    const graph = stage?.parentElement;
    if (!stage || !graph) return undefined;
    const start = (): void => latest.current.onStart();
    const stopQuiet = watchQuiet(graph, () => latest.current.onNear(), start);
    let end: ReturnType<typeof setTimeout> | undefined;
    const free = (): void => {
      handRef.current.isHeld = false;
    };
    let down: { x: number; y: number; isMouse: boolean } | undefined;
    let isDrag = false;
    let last: { x: number; y: number } | undefined;

    const onMove = (event: PointerEvent): void => {
      const { clientX: x, clientY: y, screenX, screenY } = event;
      // While the page moves below a pointer that is still, a browser can send this too.
      const moved =
        event.movementX !== 0 ||
        event.movementY !== 0 ||
        (last !== undefined && (last.x !== screenX || last.y !== screenY));
      last = { x: screenX, y: screenY };
      if (moved) start();
      if (!down?.isMouse || Math.hypot(x - down.x, y - down.y) <= still) return;
      isDrag = true;
      handRef.current.isHeld = false;
    };
    const onDown = (event: PointerEvent): void => {
      if (event.button === 0 && event.isPrimary) {
        down = { x: event.clientX, y: event.clientY, isMouse: event.pointerType === 'mouse' };
        clearTimeout(end);
        handRef.current.isHeld = true;
        handRef.current.isFinger = event.pointerType === 'touch';
      }
      start();
    };
    // The click comes after the end of the press, and it still needs the picture.
    const onEnd = ({ type }: Event): void => {
      down = undefined;
      clearTimeout(end);
      end = setTimeout(free, type === 'pointerup' ? late : 0);
    };
    const signal = new AbortController();
    const options = { signal: signal.signal };
    stage.addEventListener('pointermove', onMove, options);
    stage.addEventListener('pointerdown', onDown, options);
    stage.addEventListener('focusin', start, options);
    window.addEventListener('pointerup', onEnd, options);
    window.addEventListener('pointercancel', onEnd, options);
    window.addEventListener('click', onEnd, options);
    const own = handRef.current;
    own.pass = () => {
      const active = stage.contains(document.activeElement) ? document.activeElement : null;
      const item = active?.closest('.nd-graph-item');
      const index = item ? [...stage.querySelectorAll('.nd-graph-item')].indexOf(item) : -1;
      const inside = item && active ? [...item.querySelectorAll(focusable)].indexOf(active) : -1;
      const grab = isDrag ? down : undefined;
      return (live) => {
        if (active) {
          const id = latest.current.nodes[index]?.id;
          const node = [...live.querySelectorAll<HTMLElement>('.react-flow__node')].find((one) =>
            id === undefined ? one.tabIndex === 0 : one.dataset['id'] === id,
          );
          const target = inside >= 0 ? node?.querySelectorAll<HTMLElement>(focusable)[inside] : node;
          target?.focus({ preventScroll: true });
        }
        // The browser sent the start of this drag to the picture. The next movements go to the live graph.
        if (grab)
          document.elementFromPoint(grab.x, grab.y)?.dispatchEvent(
            new MouseEvent('mousedown', {
              bubbles: true,
              cancelable: true,
              clientX: grab.x,
              clientY: grab.y,
              view: window,
            }),
          );
      };
    };
    return () => {
      signal.abort();
      clearTimeout(end);
      stopQuiet();
      own.isHeld = false;
      own.pass = noHand().pass;
    };
  }, [handRef]);
  return (
    // oxlint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-static-element-interactions -- with the focus, the live graph starts, and it has the keys
    <div
      ref={box}
      className="nd-graph-stage nd"
      {...(isThere ? { tabIndex: 0, role: 'group', 'aria-label': label } : {})}
      onClick={(event) => {
        // The same as in the live graph.
        const items = [...event.currentTarget.querySelectorAll('.nd-graph-item')];
        const target = event.target instanceof Element ? event.target.closest('.nd-graph-item') : null;
        // Some WebKit browsers do not find the HTML in a drawing, and give the click to the drawing.
        const item = target ?? at(items, event);
        const inside = target ? undefined : at(item?.querySelectorAll(focusable) ?? [], event);
        if (inside) {
          const { clientX, clientY, ctrlKey, metaKey, shiftKey, altKey } = event;
          const keys = { ctrlKey, metaKey, shiftKey, altKey };
          inside.dispatchEvent(
            new MouseEvent('click', {
              bubbles: true,
              cancelable: true,
              view: window,
              clientX,
              clientY,
              ...keys,
            }),
          );
          return;
        }
        const id = item ? nodes[items.indexOf(item)]?.id : undefined;
        if (id === undefined) onSelect([]);
        else if (event.ctrlKey || event.metaKey || event.shiftKey)
          onSelect(selected.has(id) ? [...selected].filter((one) => one !== id) : [...selected, id]);
        else onSelect([id]);
      }}
    >
      <Drawing
        label={label}
        nodes={nodes}
        places={places}
        selected={selected}
        renderNode={renderNode}
        reading={embedded}
        least={embedded ? undefined : readable * nearly}
      />
    </div>
  );
}
