// What back-button.ts and back-provider.tsx know about an entry of ours in the history.

/** How long a move normally needs at most. A slow browser can need more, but then the move is late and not lost. */
const patience = 1000;
/** Firefox can end a move when the page adds an entry, and no event says it. In milliseconds. */
const moment = 250;

/** The key of an entry near this one, or nothing in a browser without `navigation`. */
function keyOf(by: number): string | undefined {
  const { navigation } = window;
  return navigation?.entries()[(navigation.currentEntry?.index ?? 0) + by]?.key;
}

/** A restored or copied tab can have fewer entries than its marks say. Then a move does nothing, and no event says it. */
export function canGoBack(): boolean {
  // The number of entries is only for a browser without `navigation`.
  return window.navigation?.canGoBack ?? history.length > 1;
}

/** The entry stays, but it is no longer ours. The call goes past the function that a router puts in its place. */
export function dropMark(name: string): void {
  const rest = Object.entries(Object(history.state)).filter(([key]) => key !== name);
  History.prototype.replaceState.call(history, rest.length > 0 ? Object.fromEntries(rest) : null, '');
}

// The events

type Hear = (event: PopStateEvent) => void;
const all = new Set<Hear>();
/** The address of a `hashchange` that is not for the application. */
let hushed: string | undefined;
let hushEnd: ReturnType<typeof setTimeout> | undefined;

// Chromium runs the listeners of the window in the order in which they came, also those for the capture phase. The router of
// the application must hear nothing of our moves, so these two must be older than its own. Only the import is early enough.
if (typeof window !== 'undefined') {
  window.addEventListener(
    'popstate',
    (event) => {
      for (const hear of Array.from(all)) if (!event.cancelBubble) hear(event);
    },
    true,
  );
  window.addEventListener(
    'hashchange',
    (event) => {
      if (event.newURL === hushed) event.stopImmediatePropagation();
    },
    true,
  );
}

/** Hears each step in the history before the application. The result ends this. */
export function onStep(hear: Hear): () => void {
  all.add(hear);
  return () => void all.delete(hear);
}

/** A `hashchange` comes after the `popstate` if the two addresses differ only in their last part. */
function hushHash(): void {
  hushed = location.href;
  clearTimeout(hushEnd);
  hushEnd = setTimeout(() => {
    hushed = undefined;
  }, 100);
}

// The moves

/** What the history was when a move started. */
interface Move {
  by: number;
  /** The depth of our entries at its end. */
  to: number;
  href: string;
  length: number;
  index: number;
  /** The newest entry, and the one that the move goes to. */
  top: string | undefined;
  target: string | undefined;
}

const topKey = (): string | undefined => window.navigation?.entries().at(-1)?.key;

/** The application added a page since the start of the move, and the browser is there. */
function isAtPage({ href, length, top }: Move): boolean {
  if (window.navigation) return topKey() !== top && keyOf(0) === topKey();
  return history.length > length && location.href !== href;
}

/**
 * How many entries the page that the application added is above this one. A browser without `navigation` tells only how many
 * there are, so `below` says how many of ours are between here and the start of the move.
 */
function toPage({ by, href, length, index, top }: Move, below: number): number {
  const { navigation } = window;
  if (!navigation) return history.length > length ? history.length - length + below : 0;
  const now = navigation.currentEntry?.index ?? 0;
  if (topKey() !== top) return navigation.entries().length - 1 - now;
  // The page took the place of our entry.
  return by < 0 && navigation.entries()[index]?.url !== href ? index - now : 0;
}

function travel(by: number): void {
  const key = by > 0 ? keyOf(by) : undefined;
  if (key === undefined) {
    history.go(by);
    return;
  }
  // Directly after a move, Chromium still has the old length of the history, and `go` does nothing past that.
  const { committed, finished } = window.navigation.traverseTo(key);
  for (const end of [committed, finished]) end?.catch(() => undefined);
}

export interface Moves {
  isOn: () => boolean;
  /** A move did not come in time, and it can still come. */
  isLate: () => boolean;
  go: (by: number, to: number) => void;
  /** The result is true if a step belongs to a move, or if it came from the application while a move was on its way. */
  hear: (event: PopStateEvent) => boolean;
}

/**
 * Moves that take entries of ours out of the history. The application can go to a new page while a move is on its way. The
 * browser fixed the target of the move before, so the move goes past the new page, and then we come back to it.
 */
export function movesOf({
  name,
  depth,
  wanted,
  settle,
}: {
  /** The mark in the state of an entry. */
  name: string;
  /** How many entries of ours are here. */
  depth: () => number;
  /** How many of them can stay if a move does not come. */
  wanted: () => number;
  /** Runs after each move. */
  settle: () => void;
}): Moves {
  let move: Move | undefined;
  /** The last move that did not come in time. If it comes later, it closes nothing. */
  let late: Move | undefined;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let lateEnd: ReturnType<typeof setTimeout> | undefined;

  const go = (by: number, to: number): void => {
    const [top, target] = [topKey(), keyOf(by)];
    const index = window.navigation?.currentEntry?.index ?? 0;
    move = { by, to, href: location.href, length: history.length, index, top, target };
    if (late?.target === target) late = undefined;
    clearTimeout(timer);
    timer = setTimeout(look, moment);
    travel(by);
  };
  const end = (): void => {
    clearTimeout(timer);
    move = undefined;
    settle();
  };
  /** The next step can be one of the person, so a move that is lost must not wait long. */
  const look = (): void => {
    if (!move || !isAtPage(move)) {
      // A browser can refuse a move, and then it says nothing.
      timer = setTimeout(giveUp, patience - moment);
      return;
    }
    late = move;
    clearTimeout(lateEnd);
    lateEnd = setTimeout(() => {
      late = undefined;
    }, patience);
    end();
  };
  /** Never tries it again: if the first move is only late, two moves would leave the page. */
  const giveUp = (): void => {
    if (depth() > wanted()) {
      clearTimeout(lateEnd);
      late = move;
      dropMark(name);
    }
    end();
  };
  /** Goes to the page of the application, if there is a new one. */
  const goToPage = (from: Move): boolean => {
    const missed = from.by < 0 ? depth() - from.to : 0;
    // A long history has a limit for its length, and then only a wrong depth says that there is a new page.
    const steps = toPage(from, from.by < 0 ? -from.by - missed : 0) || Math.max(missed, 0);
    if (steps > 0 || from.by > 0) hushHash();
    if (steps > 0) go(steps, from.to);
    return steps > 0;
  };
  return {
    isOn: () => move !== undefined,
    isLate: () => late !== undefined,
    go,
    hear: (event) => {
      if (late?.target !== undefined && late.target === keyOf(0)) {
        const from = late;
        late = undefined;
        event.stopImmediatePropagation();
        // A new popup lost its entry with this move.
        if (!goToPage(from)) setTimeout(settle);
        return true;
      }
      // The person went on, so a late move cannot be told from their own steps any more.
      late = undefined;
      if (!move) return false;
      // The application set `location.hash`, and its router must hear it.
      if (isAtPage(move)) return true;
      event.stopImmediatePropagation();
      if (!goToPage(move)) end();
      return true;
    },
  };
}
