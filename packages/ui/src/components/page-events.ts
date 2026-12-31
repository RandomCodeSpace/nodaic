// One listener of the page for each kind of event, for all parts. A listener costs memory, and its call an object and a way
// into the script for each event. A page has hundreds of parts, and many of them wait for the same event.

interface Events extends WindowEventMap {
  selectionchange: Event;
  visibilitychange: Event;
}

/**
 * When a part hears an event:
 * - `first`: before all other parts, also if one of them stopped the event for the page.
 * - `start`: before the elements of the page.
 * - `end`: after the elements of the page, if none of them stopped the event.
 */
type Turn = 'first' | 'start' | 'end';
type Run<Type extends keyof Events> = (event: Events[Type]) => void;
type Runs = Set<Run<keyof Events>>;

const waiting: Record<Turn, Map<string, Runs>> = { first: new Map(), start: new Map(), end: new Map() };
/** With these, the browser does not wait for the script before it scrolls. */
const passive = new Set(['scroll', 'wheel', 'touchmove', 'touchstart']);
let stopped: Event | undefined;
let ended: Event | undefined;

/** The page does not get this event. The other parts with the turn `first` still do. */
export function stopForPage(event: Event): void {
  stopped = event;
  event.stopPropagation();
}

/** Nobody hears this event any more, also no other part. */
export function stopForAll(event: Event): void {
  stopped = event;
  ended = event;
  event.stopImmediatePropagation();
}

function call(turn: Turn, event: Event): void {
  const all = waiting[turn].get(event.type);
  if (!all) return;
  // What a part adds or removes now is as with listeners of the browser: a new one waits for the next event.
  for (const run of Array.from(all)) {
    if (ended === event) return;
    try {
      if (all.has(run)) Reflect.apply(run, undefined, [event]);
    } catch (error) {
      reportError(error);
    }
  }
}

function hearStart(event: Event): void {
  call('first', event);
  if (stopped !== event) call('start', event);
  forget();
}

function hearEnd(event: Event): void {
  call('end', event);
  forget();
}

/** An event holds its element, also when that is out of the page. */
function forget(): void {
  stopped = undefined;
  ended = undefined;
}

function change(type: string, turn: Turn, on: boolean): void {
  const method = on ? 'addEventListener' : 'removeEventListener';
  window[method](type, turn === 'end' ? hearEnd : hearStart, {
    capture: turn !== 'end',
    passive: passive.has(type),
  });
}

const isHeard = (type: string, turn: Turn): boolean =>
  turn === 'end' ? waiting.end.has(type) : waiting.first.has(type) || waiting.start.has(type);

/** Runs `run` for each event of this kind in the page. The result ends this. */
export function onPage<Type extends keyof Events>(
  type: Type,
  run: Run<Type>,
  turn: Turn = 'start',
): () => void {
  if (!isHeard(type, turn)) change(type, turn, true);
  const all: Runs = waiting[turn].get(type) ?? new Set();
  waiting[turn].set(type, all);
  // A function of its own, so that two parts can give the same one.
  const own: Run<keyof Events> = (event) => Reflect.apply(run, undefined, [event]);
  all.add(own);
  return () => {
    if (!all.delete(own) || all.size > 0) return;
    waiting[turn].delete(type);
    if (!isHeard(type, turn)) change(type, turn, false);
  };
}

/** More than one kind. The result ends all of them. */
export function onPageAll<Type extends keyof Events>(
  types: readonly Type[],
  run: Run<Type>,
  turn?: Turn,
): () => void {
  const ends = types.map((type) => onPage(type, run, turn));
  return () => {
    for (const end of ends) end();
  };
}

// An event that is only about one element, for example the scroll of a box

type OwnType = 'scroll' | 'focus' | 'blur';
const elements = new Map<OwnType, { own: Map<EventTarget, Set<() => void>>; end: () => void }>();

/** Runs `run` when this element itself scrolls, or gets or loses the focus. */
export function onOwn(element: EventTarget, type: OwnType, run: () => void): () => void {
  let kind = elements.get(type);
  if (!kind) {
    const own = new Map<EventTarget, Set<() => void>>();
    const tell = ({ target }: Event): void => {
      for (const each of (target && own.get(target)) ?? []) each();
    };
    kind = { own, end: onPage(type, tell) };
    elements.set(type, kind);
  }
  const { own, end } = kind;
  const all = own.get(element) ?? new Set();
  own.set(element, all.add(run));
  return () => {
    if (!all.delete(run)) return;
    if (all.size === 0) own.delete(element);
    if (own.size > 0) return;
    end();
    elements.delete(type);
  };
}
