// What React knows about a long history. It is pure, because React can throw a picture away and start again.
import type { PageAction, Shown } from './page-engine.ts';
import {
  addPage,
  dropItems,
  hasMore,
  isConnected,
  joinEnd,
  keepLive,
  keyOf,
  startAtChunk,
  startWith,
  withLive,
  type PageItem,
  type PageWindow,
} from './page-window.ts';

export interface PageState<Item extends PageItem> {
  window: PageWindow<Item>;
  live: readonly Item[];
  /** Only the last items are in the first picture. */
  tail: boolean;
  /** The first of the newest items when the end was read. No question about them is open any more. */
  joined?: string | undefined;
}

/** The first picture has so many items. */
const firstItems = 4;

export function pageReducer<Item extends PageItem>(
  state: PageState<Item>,
  action: PageAction<Item>,
): PageState<Item> {
  const { window, live } = state;
  const [first] = live;
  /** The end is in the page now, so the newest items of the application go there. */
  const at = (next: PageWindow<Item>): PageState<Item> => ({
    ...state,
    window: next,
    joined: first && !hasMore(next, 'newer') ? keyOf(first) : undefined,
  });
  switch (action.type) {
    case 'start': {
      return {
        ...at(startWith(window, action.page)),
        tail: action.tail === true && action.page.items.length > firstItems,
      };
    }
    case 'chunk': {
      return at(startAtChunk(window, action.page, action.chunk, action.from));
    }
    case 'page': {
      const next = addPage(window, action.page, action.side, action.next);
      return next === window ? state : action.side === 'newer' ? at(next) : { ...state, window: next };
    }
    case 'end': {
      return at(joinEnd(window, action.page));
    }
    case 'drop': {
      // The newest items of the application can go out too, so they are a part of the history first.
      return { ...state, window: dropItems(keepLive(window, live), action.side, action.count) };
    }
    case 'whole': {
      return state.tail ? { ...state, tail: false } : state;
    }
    case 'live': {
      const next = keepLive(window, live);
      const [now] = action.live;
      const joined = now !== undefined && state.joined === keyOf(now);
      return {
        ...state,
        live: action.live,
        // After a lost connection, items between the two can be missing.
        window: joined || isConnected(next, action.live) ? next : { ...next, newer: true },
      };
    }
    default: {
      return state;
    }
  }
}

export function shownOf<Item extends PageItem>({ window, live, tail }: PageState<Item>): Shown<Item> {
  const items = withLive(window, live);
  return { window, items: tail ? items.slice(-firstItems) : items, tail };
}
