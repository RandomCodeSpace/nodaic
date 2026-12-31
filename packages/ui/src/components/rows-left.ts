import type { ReactElement } from 'react';
import type { RowItem, RowSection, RowWide } from './rows-plan.ts';

// A row that leaves the list, for example because a person settled it, keeps its place and its height for some time. So no
// other row comes under the pointer, and a person can take the press back where they made it.

/** What a row says that leaves the list. */
export interface RowLeave {
  /** What happened to it, for example "Settled". */
  text: string;
  /** Without it, the row has a tick. */
  icon?: ReactElement | undefined;
  /** The person wants it back. */
  onUndo: () => void;
}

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

/** If the row is at its place again. */
export function isBack(sections: readonly RowSection[], { id, path, section: { id: own } }: Left): boolean {
  const section = sections.find((one) => one.id === own);
  const found = section && findIn(section.rows, id, []);
  return found !== undefined && found.path.join('\n') === path.join('\n');
}
