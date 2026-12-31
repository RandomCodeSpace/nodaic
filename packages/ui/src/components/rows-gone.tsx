import {
  memo,
  useEffect,
  useRef,
  type Dispatch,
  type ReactElement,
  type RefObject,
  type SetStateAction,
} from 'react';
import { announce } from './announce.ts';
import { Button } from './button.tsx';
import { CheckIcon } from './icons.tsx';
import { lastInput, watchInput } from './last-input.ts';
import type { RowLeave } from './rows-left.ts';
import type { RowItem, RowSection, RowWide } from './rows-plan.ts';
import { WideWords } from './rows-wide.tsx';
import { useLayoutEffect } from './use-layout-effect.ts';
import { useWords } from './words.tsx';

// A row that leaves the list, for example because a person settled it, keeps its place and its height for some time. So no
// other row comes under the pointer, and a person can take the press back where they made it. `rows-left.ts` loads this file.

/** What stands in the place of the row. It has a key of its own, because the row can be in a different section now. */
export class LeftRow implements RowItem {
  readonly id: string;
  readonly title: string;
  /** The words are in the second line, if the row had one. */
  readonly detail: string | undefined;
  /** It still says what the row was about. */
  readonly wide: RowWide | undefined;
  readonly leave: RowLeave;
  constructor({ id, title, wide }: RowItem, hasLines: boolean, leave: RowLeave) {
    this.id = leftKey(id);
    this.title = title;
    this.detail = hasLines ? leave.text : undefined;
    this.wide = wide;
    this.leave = leave;
  }
}

export const leftKey = (id: string): string => ` left ${id}`;

/** Where a row is in a list: the rows around it, and what stands before it, the nearest first. */
export interface RowPlace {
  id: string;
  row: RowItem;
  path: readonly string[];
  before: readonly string[];
  section: RowSection;
  sectionsBefore: readonly string[];
}

export interface Left extends RowPlace {
  inPlace: LeftRow;
  /** It stays at least until this time, in milliseconds of the page. */
  until: number;
  /** The person took it back. It waits for the row. */
  undone: boolean;
}

type Around = Pick<RowPlace, 'id' | 'row' | 'path' | 'before'>;

const idsBefore = (items: readonly { id: string }[], at: number): readonly string[] =>
  items
    .slice(0, at)
    .map(({ id }) => id)
    .toReversed();

function findIn(rows: readonly RowItem[], id: string, path: readonly string[]): Around | undefined {
  for (const [at, row] of rows.entries()) {
    if (row.id === id) return { id, row, path, before: idsBefore(rows, at) };
    const found = row.rows && findIn(row.rows, id, [...path, row.id]);
    if (found) return found;
  }
  return undefined;
}

export function placeOf(sections: readonly RowSection[], id: string): RowPlace | undefined {
  for (const [at, section] of sections.entries()) {
    const found = findIn(section.rows, id, []);
    if (found) return { ...found, section, sectionsBefore: idsBefore(sections, at) };
  }
  return undefined;
}

/** The place after the nearest one that is still there. */
function placeAfter(items: readonly { id: string }[], before: readonly string[]): number {
  for (const id of before) {
    const at = items.findIndex((item) => item.id === id);
    if (at >= 0) return at + 1;
  }
  return 0;
}

const put = <Item,>(items: readonly Item[], at: number, item: Item, instead: number): readonly Item[] => [
  ...items.slice(0, at),
  item,
  ...items.slice(at + instead),
];

function putRow(rows: readonly RowItem[], left: Left, path: readonly string[]): readonly RowItem[] {
  const [next, ...deeper] = path;
  if (next !== undefined)
    return rows.map((row) =>
      row.id === next ? { ...row, rows: putRow(row.rows ?? [], left, deeper) } : row,
    );
  const own = rows.findIndex(({ id }) => id === left.id);
  // It came back.
  if (own >= 0 && left.undone) return rows;
  return own < 0
    ? put(rows, placeAfter(rows, left.before), left.inPlace, 0)
    : put(rows, own, left.inPlace, 1);
}

/** The list together with the rows that left it. */
export function withLeft(sections: readonly RowSection[], lefts: readonly Left[]): readonly RowSection[] {
  let all = sections;
  for (const left of lefts) {
    const at = all.findIndex(({ id }) => id === left.section.id);
    const section = all[at] ?? { ...left.section, rows: [] };
    const rows = putRow(section.rows, left, left.path);
    if (rows !== section.rows)
      all = put(
        all,
        at < 0 ? placeAfter(all, left.sectionsBefore) : at,
        { ...section, rows },
        at < 0 ? 0 : 1,
      );
  }
  return all;
}

/** If the row is at its place again. */
export function isBack(sections: readonly RowSection[], { id, path, section: { id: own } }: Left): boolean {
  const section = sections.find((one) => one.id === own);
  const found = section && findIn(section.rows, id, []);
  return found !== undefined && found.path.join('\n') === path.join('\n');
}

/** So long a person can take it back, in milliseconds. It stays longer while the pointer or a key uses the list. */
const least = 8000;

/** What this file needs from its list. */
export interface LeftList {
  view: RefObject<HTMLElement | null>;
  /** The row whose control gets the focus as soon as it is there. */
  next: { current: string | undefined };
  lefts: readonly Left[];
  setLefts: Dispatch<SetStateAction<readonly Left[]>>;
  /** What the application gives, and the same with the rows that left. */
  given: readonly RowSection[];
  shown: readonly RowSection[];
  hasLines: (row: RowItem) => boolean;
  /** The key of the row that has the element. */
  rowOf: (element: Element) => string | undefined;
  controlOf: (key: string) => HTMLElement | null;
}

const isFree = (element: Element | null): element is null => element === null || element === document.body;

/** Takes a row out of a list, and keeps its place with a button that brings it back. */
export function startLeave(
  { view, next, setLefts, shown, hasLines, rowOf }: LeftList,
  id: string,
  how: RowLeave,
): void {
  const place = placeOf(shown, id);
  const list = view.current;
  if (!place || !list) return;
  watchInput();
  const { activeElement } = document;
  if (isFree(activeElement) || rowOf(activeElement) === id) next.current = leftKey(id);
  else announce(list, `${place.row.title}: ${how.text}`);
  const left: Left = {
    ...place,
    inPlace: new LeftRow(place.row, hasLines(place.row), how),
    until: performance.now() + least,
    undone: false,
  };
  setLefts((all) => [...all.filter((one) => one.id !== id), left]);
}

/** The person took the row with this key back. */
export function startUndo({ next, lefts, setLefts }: LeftList, key: string): void {
  const left = lefts.find(({ inPlace }) => inPlace.id === key);
  if (!left || left.undone) return;
  next.current = left.id;
  const undone: Left = { ...left, undone: true, until: performance.now() + least };
  setLefts((all) => all.map((one) => (one === left ? undone : one)));
  left.inPlace.leave.onUndo();
}

function focusNext({ view, next, controlOf }: LeftList): void {
  const key = next.current;
  if (key === undefined) return;
  const { activeElement } = document;
  // The person went on somewhere else.
  if (!isFree(activeElement) && !view.current?.contains(activeElement)) next.current = undefined;
  const control = next.current === undefined ? null : controlOf(key);
  if (!control) return;
  next.current = undefined;
  control.focus({ preventScroll: true });
}

/** Draws nothing. While rows of the list are gone, it moves the focus to them, and gives their places free later. */
export function LeftWatch({ list }: { list: LeftList }): null {
  const { view, lefts, setLefts, given, controlOf } = list;
  useLayoutEffect(() => focusNext(list));

  const latest = useRef(controlOf);
  useEffect(() => {
    latest.current = controlOf;
    if (lefts.some((left) => left.undone && isBack(given, left)))
      setLefts((all) => all.filter((left) => !left.undone || !isBack(given, left)));
  });

  useEffect(() => {
    const element = view.current;
    if (!element) return undefined;
    let timer: ReturnType<typeof setTimeout> | undefined;
    // A finger leaves the state of the pointer on what it touched.
    let over = matchMedia('(hover: hover)').matches && element.matches(':hover');
    const look = (): void => {
      clearTimeout(timer);
      const now = performance.now();
      const focused = lastInput.byKey ? document.activeElement : null;
      const stays = ({ until, undone, inPlace }: Left): boolean =>
        now < until || (!undone && (over || (focused !== null && focused === latest.current(inPlace.id))));
      if (!lefts.every(stays)) setLefts((all) => all.filter(stays));
      const soon = Math.min(...lefts.map(({ until }) => until).filter((until) => until > now));
      if (Number.isFinite(soon)) timer = setTimeout(look, soon - now);
    };
    const enter = (): void => {
      over = true;
    };
    const leave = (): void => {
      over = false;
      look();
    };
    // The next element gets the focus after this event.
    const blur = (): void => queueMicrotask(look);
    look();
    element.addEventListener('pointerenter', enter);
    element.addEventListener('pointerleave', leave);
    element.addEventListener('focusout', blur);
    return () => {
      clearTimeout(timer);
      element.removeEventListener('pointerenter', enter);
      element.removeEventListener('pointerleave', leave);
      element.removeEventListener('focusout', blur);
    };
  }, [lefts, setLefts, view]);
  return null;
}

/** The place of a row that left the list. */
export const Gone = memo(function Gone({
  row: { id, title, detail, wide: words, leave },
  isChild,
  level,
  stop,
  wide,
}: {
  row: LeftRow;
  isChild: boolean;
  level: number;
  stop: boolean;
  wide: boolean;
}): ReactElement {
  const { undo } = useWords();
  return (
    <li
      className="nd-items-row nd"
      data-child={isChild ? '' : undefined}
      data-level={level || undefined}
      data-gone={detail !== undefined && !isChild ? 'lines' : ''}
      data-wide={wide ? '' : undefined}
    >
      {leave.icon ?? <CheckIcon />}
      <span className="nd-items-name nd" dir="auto">
        {title}
      </span>{' '}
      <span className="nd-items-detail nd" dir="auto">
        {leave.text}
      </span>
      {wide ? <WideWords wide={words} isChild={isChild} /> : null}
      <Button
        size="small"
        data-act="undo"
        data-key={id}
        aria-label={`${undo}: ${title}, ${leave.text}`}
        tabIndex={stop ? 0 : -1}
      >
        {undo}
      </Button>
    </li>
  );
});
