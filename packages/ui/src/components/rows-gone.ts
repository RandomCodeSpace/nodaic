import { useEffect, useRef, type Dispatch, type RefObject, type SetStateAction } from 'react';
import { announce } from './announce.ts';
import { lastInput, watchInput } from './last-input.ts';
import type { RowLeave } from './rows-left.ts';
import type { RowItem, RowSection, RowWide } from './rows-plan.ts';
import { useLayoutEffect } from './use-layout-effect.ts';

// A row that leaves the list, for example because a person settled it, keeps its place and its height for some time. So no
// other row comes under the pointer, and a person can take the press back where they made it. `rows-left.tsx` loads this file.
// TRAP: a file that loads later must not import a module that `index.ts` exports, see `tests/late-parts.test.ts`.

/** What stands in the place of the row. It has a key of its own, because the row can be in a different section now. */
export class LeftRow implements RowItem {
  readonly id: string;
  /** The row that left. */
  readonly of: string;
  readonly title: string;
  /** The words are in the second line, if the row had one. */
  readonly detail: string | undefined;
  /** It still says what the row was about. */
  readonly wide: RowWide | undefined;
  readonly leave: RowLeave;
  constructor({ id, title, wide }: RowItem, hasLines: boolean, leave: RowLeave) {
    this.id = leftKey(id);
    this.of = id;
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
  /** Where the row was at that moment, for example in the section of the settled ones. */
  from?: string | undefined;
  /** Where its place was on the screen when the person took it back. */
  top?: number | undefined;
}

type Around = Pick<RowPlace, 'id' | 'row' | 'path' | 'before'>;

/** The place of a row that left counts for the row too, because this can come back into it. */
const idsBefore = (items: readonly { id: string }[], at: number): readonly string[] =>
  items
    .slice(0, at)
    .flatMap((item) => (item instanceof LeftRow ? [item.of, item.id] : [item.id]))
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

const put = <Item>(items: readonly Item[], at: number, item: Item, instead: number): readonly Item[] => [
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

const whereIs = ({ section, path }: Pick<RowPlace, 'section' | 'path'>): string =>
  [section.id, ...path].join('\n');

/** If the row is in the list again: at its old place, or at a different one than the one where the person took it back. */
export function isBack(sections: readonly RowSection[], left: Left): boolean {
  const place = placeOf(sections, left.id);
  if (!place) return false;
  const now = whereIs(place);
  return now === whereIs(left) || now !== left.from;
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
  /** Draws the row and brings it into view. `false`: it is not in the list, or in a closed part of it. */
  goTo: (key: string) => boolean;
  /** Says "here it is". */
  light: (row: Element | null) => void;
}

const isFree = (element: Element | null): element is null => element === null || element === document.body;

const partOf = (control: HTMLElement | null): Element | null => control?.closest('.nd-items-row') ?? null;
const topOf = (control: HTMLElement | null): number | undefined =>
  partOf(control)?.getBoundingClientRect().top;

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
export function startUndo({ next, lefts, setLefts, given, controlOf }: LeftList, key: string): void {
  const left = lefts.find(({ inPlace }) => inPlace.id === key);
  if (!left || left.undone) return;
  next.current = left.id;
  const place = placeOf(given, left.id);
  const from = place && whereIs(place);
  const undone: Left = {
    ...left,
    undone: true,
    from,
    until: performance.now() + least,
    top: topOf(controlOf(key)),
  };
  setLefts((all) => all.map((one) => (one === left ? undone : one)));
  left.inPlace.leave.onUndo();
}

function focusNext({ view, next, controlOf, goTo, light, lefts, given }: LeftList): void {
  const key = next.current;
  // The row can still be where it went. The focus would go away with it.
  if (key === undefined || lefts.some((left) => left.undone && left.id === key && !isBack(given, left)))
    return;
  const { activeElement } = document;
  // The person went on somewhere else.
  if (!isFree(activeElement) && !view.current?.contains(activeElement)) next.current = undefined;
  if (next.current === undefined) return;
  const control = controlOf(key);
  const back = lefts.find((left) => left.undone && left.id === key);
  if (control) {
    next.current = undefined;
    control.focus({ preventScroll: true });
  }
  if (!back) return;
  // The row can come back at a different place, also far away, where it is not in the page. The list knows its new places only
  // after this step. It is still before the picture.
  queueMicrotask(() => {
    if (next.current === key) next.current = undefined;
    const now = topOf(controlOf(key));
    if (now !== undefined && back.top !== undefined && Math.abs(now - back.top) < 1) return;
    if (!goTo(key)) return;
    const own = controlOf(key);
    if (!control) own?.focus({ preventScroll: true });
    light(partOf(own));
  });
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
    /** The button that goes away can lose the focus, and then this looks again before the new list is here. */
    const ended = new Set<Left>();
    // A finger leaves the state of the pointer on what it touched.
    let over = matchMedia('(hover: hover)').matches && element.matches(':hover');
    const look = (): void => {
      clearTimeout(timer);
      const now = performance.now();
      const focused = lastInput.byKey ? document.activeElement : null;
      const stays = ({ until, undone, inPlace }: Left): boolean =>
        now < until || (!undone && (over || (focused !== null && focused === latest.current(inPlace.id))));
      for (const left of lefts) {
        if (ended.has(left) || stays(left)) continue;
        ended.add(left);
        setLefts((all) => all.filter((one) => one !== left));
        if (!left.undone) left.inPlace.leave.onEnd?.();
      }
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
