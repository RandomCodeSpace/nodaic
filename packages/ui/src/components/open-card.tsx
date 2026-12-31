import {
  useCallback,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactElement,
  type ReactNode,
} from 'react';
import { isRtl } from './direction.ts';
import { useLayoutEffect } from './use-layout-effect.ts';

// One line of a list opens in its place: it becomes a light card with free content below the line, and all other rows keep
// their order. `Rows`, `TaskList` and `Row` share it. The content is asked only for what is open.

interface ContentOf {
  /**
   * What a row shows in its place when a press opens it. It is asked only for the rows that are open. Escape closes the row,
   * and a field in it that must keep its words takes this key itself.
   */
  contentOf: (id: string) => ReactNode;
}

/** The application keeps what is open and gets each change, or the list keeps it. */
type Opened<Value> =
  | { opened?: never; defaultOpened?: Value | undefined; onOpenedChange?: (opened: Value) => void }
  | { opened: Value | undefined; defaultOpened?: never; onOpenedChange: (opened: Value) => void };

/** The rows of a list open in their place. */
export type OpensInPlace =
  /** One row at a time. `null`: none is open. */
  | (ContentOf & { multiple?: false | undefined } & Opened<string | null>)
  /** Each row opens and closes on its own. */
  | (ContentOf & { multiple: true } & Opened<readonly string[]>);

export interface NeverOpens {
  contentOf?: undefined;
  multiple?: undefined;
  opened?: undefined;
  defaultOpened?: undefined;
  onOpenedChange?: undefined;
}

type Ids = ReadonlySet<string>;
type OneOrMany = string | null | readonly string[] | undefined;

const none: Ids = new Set();
const idsOf = (value: OneOrMany): Ids =>
  value === undefined || value === null ? none : new Set(typeof value === 'string' ? [value] : value);

/** What is open in a list, and a press that opens or closes a row. */
export function useOpened(
  { contentOf, multiple = false, opened, defaultOpened, onOpenedChange }: OpensInPlace | NeverOpens,
  /** What was open at the last visit, and a place to keep it. */
  last?: { readonly opened: Ids | undefined; keepOpened: (ids: Ids) => void },
): { ids: Ids; toggle: (id: string) => void } {
  const [own, setOwn] = useState(() => last?.opened ?? idsOf(defaultOpened));
  // An array that is new in each drawing has the same content most of the time.
  const given = opened === undefined ? undefined : JSON.stringify([...idsOf(opened)]);
  const ids = useMemo(
    // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- it is the line above
    () => (given === undefined ? own : new Set(JSON.parse(given) as string[])),
    [given, own],
  );
  return {
    ids: contentOf ? ids : none,
    toggle: (id) => {
      const next = new Set(multiple ? ids : [...ids].filter((one) => one === id));
      if (!next.delete(id)) next.add(id);
      last?.keepOpened(next);
      setOwn(next);
      // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- `multiple` says which of the two it is
      const tell = onOpenedChange as ((opened: OneOrMany) => void) | undefined;
      tell?.(multiple ? [...next] : next.has(id) ? id : null);
    },
  };
}

/** Escape for a part of the page that is open, and not for the letters that a person puts together. */
export const isClosingKey = (event: KeyboardEvent): boolean =>
  event.key === 'Escape' && !event.defaultPrevented && !event.nativeEvent.isComposing;

/** Right opens a row and Left closes it, or the other way in a page from right to left. Escape closes it too. */
export function foldByKey(event: KeyboardEvent<HTMLElement>, isOpen: boolean, toggle: () => void): void {
  if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
  const [start, end] = isRtl(event.currentTarget) ? ['ArrowRight', 'ArrowLeft'] : ['ArrowLeft', 'ArrowRight'];
  if (!(isOpen && isClosingKey(event)) && event.key !== (isOpen ? start : end)) return;
  event.preventDefault();
  toggle();
}

/** The ground of a card has a line around it, and this much is free around the card. */
const room = 6;

/** The nearest box around a row that scrolls, or the page. */
function boxOf(row: Element): Element | null {
  for (let box = row.parentElement; box && box !== document.body; box = box.parentElement)
    if (box.scrollHeight > box.clientHeight && /^(?:auto|scroll)$/.test(getComputedStyle(box).overflowY))
      return box;
  return document.scrollingElement;
}

/** The smallest scroll that shows a row with its content. Only its list scrolls. A high card shows its start. */
function showInBox(row: Element): void {
  const box = boxOf(row);
  if (!box) return;
  const isPage = box === document.scrollingElement;
  const start = isPage ? 0 : box.getBoundingClientRect().top + box.clientTop;
  const { top, bottom } = row.getBoundingClientRect();
  const above = top - room - start;
  const below = bottom + room - (start + box.clientHeight);
  if (above < 0) box.scrollTop += above;
  else if (below > 0) box.scrollTop += Math.min(above, below);
}

const focusIsLost = (): boolean =>
  document.activeElement === null || document.activeElement === document.body;

/**
 * Brings what opens into view. `find` gives the press of a row in the page, and `goTo` looks for one that is not drawn.
 * What is open at the start moves nothing.
 */
export function useShowOpened(
  ids: Ids,
  find: (id: string) => HTMLElement | null | undefined,
  goTo?: (id: string) => boolean,
): void {
  const before = useRef(ids);
  useLayoutEffect(() => {
    const id = [...ids].findLast((one) => !before.current.has(one));
    before.current = ids;
    if (id === undefined) return;
    const show = (): void => {
      const press = find(id);
      const row = press?.parentElement;
      if (!row) return;
      // A link in a card opened a different row, and went away with its card.
      if (focusIsLost()) press.focus({ preventScroll: true });
      // The engine of a long list holds the place of the pressed row in its own observer, which is older than this one. So
      // both changes are in one picture.
      const size = new ResizeObserver(() => {
        size.disconnect();
        showInBox(row);
      });
      size.observe(row);
    };
    if (find(id)) show();
    // The list draws it at once, and React permits this only after its own drawing.
    else if (goTo) queueMicrotask(() => goTo(id) && show());
    // oxlint-disable-next-line react-hooks/exhaustive-deps -- the functions of the drawing that has the new row
  }, [ids]);
}

/** The free content of a row that is open. The row draws the ground around both. */
export function OpenCard({
  onClose,
  opener,
  label,
  children,
}: {
  onClose: () => void;
  /** What gets the focus back, if a press on the row did not open it. */
  opener?: (() => HTMLElement | null | undefined) | undefined;
  /** The name of the row, if the focus comes here at once. */
  label?: string | undefined;
  children: ReactNode;
}): ReactElement {
  const card = useRef<HTMLDivElement>(null);
  const latest = useRef(opener);
  useLayoutEffect(() => {
    latest.current = opener;
  });
  useLayoutEffect(() => {
    const element = card.current;
    const press = element?.parentElement?.querySelector<HTMLElement>(':scope > [aria-expanded]');
    return () => {
      if (!element?.contains(document.activeElement)) return;
      // A different part can take the focus in the same drawing.
      queueMicrotask(() => {
        if (element.isConnected || !focusIsLost()) return;
        const control = latest.current?.() ?? press;
        control?.focus({ preventScroll: true });
      });
    };
  }, []);
  const key = useCallback(
    (event: KeyboardEvent<HTMLElement>) => {
      // React also gives the keys of a window that opened from here.
      if (
        !isClosingKey(event) ||
        !(event.target instanceof Node && event.currentTarget.contains(event.target))
      )
        return;
      event.preventDefault();
      onClose();
    },
    [onClose],
  );
  return (
    // A press on its text gives it the focus, so that Escape is for it.
    // oxlint-disable-next-line jsx-a11y/no-static-element-interactions -- it only hears Escape
    <div
      ref={card}
      role={label === undefined ? undefined : 'group'}
      aria-label={label}
      className="nd-open-card nd-flow nd"
      tabIndex={-1}
      onKeyDown={key}
    >
      {children}
    </div>
  );
}
