import type { CellValue, SortedColumn } from '../types.ts';
import {
  comparer,
  fold,
  isEmpty,
  isNumeric,
  readColumn,
  type ColumnKind,
  type ColumnReader,
  type SortValue,
} from '../values.ts';

/** What a person types or selects for one column. The texts of a range are as the person typed them. */
export type Filter = { text: string } | { values: readonly string[] } | { from: string; to: string };

export interface ViewState {
  readonly sort: SortedColumn | undefined;
  readonly filters: ReadonlyMap<string, Filter>;
  /** The key of the column that makes the groups. */
  readonly group: string | undefined;
  /** The groups that are closed. */
  readonly folded: ReadonlySet<string>;
  /** Page numbers start at one. */
  readonly page: number;
}

export const untouched: ViewState = {
  sort: undefined,
  filters: new Map(),
  group: undefined,
  folded: new Set(),
  page: 1,
};

interface CoreColumn {
  readonly key: string;
  readonly kind: ColumnKind | undefined;
  readonly value: (row: unknown) => CellValue;
}

/** One column of the present rows. It reads its cells only when somebody needs them. */
export interface Lane {
  readonly values: readonly CellValue[];
  readonly reader: ColumnReader;
  readonly sorted: readonly SortValue[];
}

export type Lanes = (key: string) => Lane;

export function lanesOf(columns: readonly CoreColumn[], rows: readonly unknown[], locale: string): Lanes {
  const known = new Map<string, Lane>();
  return (key) => {
    const old = known.get(key);
    if (old) return old;
    const column = columns.find((one) => one.key === key);
    const values = rows.map((row) => column?.value(row));
    const reader = readColumn(values, locale, column?.kind);
    const lane = { values, reader, sorted: values.map(reader.read) };
    known.set(key, lane);
    return lane;
  };
}

/** The text of a cell, for a filter and a group. An empty cell has none. */
export function textOf(value: CellValue): string {
  return isEmpty(value) ? '' : String(value).trim();
}

function tester(filter: Filter, { values, sorted, reader }: Lane): ((index: number) => boolean) | undefined {
  if ('values' in filter) {
    const chosen = new Set(filter.values);
    return chosen.size === 0 ? undefined : (index) => chosen.has(textOf(values[index]));
  }
  if ('text' in filter) {
    const part = fold(filter.text.trim());
    return part === '' ? undefined : (index) => fold(String(values[index] ?? '')).includes(part);
  }
  if (reader.kind === 'date') {
    const { from, to } = filter;
    if (from === '' && to === '') return undefined;
    return (index) => {
      const day = String(sorted[index] ?? '').slice(0, 10);
      return day !== '' && (from === '' || day >= from) && (to === '' || day <= to);
    };
  }
  const from = reader.bound(filter.from);
  const to = reader.bound(filter.to);
  if (from === undefined && to === undefined) return undefined;
  return (index) => {
    const value = sorted[index];
    return typeof value === 'number' && value >= (from ?? -Infinity) && value <= (to ?? Infinity);
  };
}

export interface Group {
  /** The text of the cells */
  readonly key: string;
  /** The rows by their place in `rows` */
  readonly rows: readonly number[];
}

/** One line of the table: a row, or the head of a group. */
export type Line = number | Group;

export interface View {
  /** The rows that pass the filters, in the order of the sort */
  readonly found: readonly number[];
  readonly groups: readonly Group[];
  /** The lines of this page */
  readonly lines: readonly Line[];
  /** The lines of all pages */
  readonly all: readonly Line[];
  readonly page: number;
  readonly pages: number;
  /** A filter that has an effect. A field with half of a number has none. */
  readonly filtered: ReadonlySet<string>;
}

export const pageSize = 50;
/** From this number of rows on, the table has pages. */
export const manyRows = 100;

/** The lines that the table shows now. */
export function viewOf(count: number, lanes: Lanes, state: ViewState, locale: string): View {
  const { sort, filters, group, folded, page } = state;
  let found = Array.from({ length: count }, (_, index) => index);
  const filtered = new Set<string>();
  for (const [key, filter] of filters) {
    const passes = tester(filter, lanes(key));
    if (!passes) continue;
    filtered.add(key);
    found = found.filter(passes);
  }
  if (sort) {
    const { sorted } = lanes(sort.key);
    const compare = comparer(locale);
    const side = sort.direction === 'descending' ? -1 : 1;
    found.sort((a, b) => {
      const first = sorted[a];
      const second = sorted[b];
      // An empty cell is last in both directions. Equal rows keep their order.
      if (first === undefined || second === undefined)
        return Number(first === undefined) - Number(second === undefined) || a - b;
      return compare(first, second) * side || a - b;
    });
  }
  const groups = group === undefined ? [] : groupsOf(found, lanes(group).values);
  const all: Line[] =
    group === undefined ? found : groups.flatMap((one) => (folded.has(one.key) ? [one] : [one, ...one.rows]));
  const pages = count < manyRows ? 1 : Math.max(1, Math.ceil(all.length / pageSize));
  const now = Math.min(Math.max(1, page), pages);
  const start = (now - 1) * pageSize;
  let lines = pages === 1 ? all : all.slice(start, start + pageSize);
  const [first] = lines;
  // A group that continues on this page shows its head again.
  if (group !== undefined && typeof first === 'number') {
    const head = groups.find(({ rows }) => rows.includes(first));
    if (head) lines = [head, ...lines];
  }
  return { found, groups, lines, all, page: now, pages, filtered };
}

/** The groups are in the order of their first row, so a sort of the rows sorts them too. */
function groupsOf(rows: readonly number[], values: readonly CellValue[]): Group[] {
  const groups = new Map<string, number[]>();
  for (const row of rows) {
    const key = textOf(values[row]);
    const known = groups.get(key);
    if (known) known.push(row);
    else groups.set(key, [row]);
  }
  return [...groups].map(([key, members]) => ({ key, rows: members }));
}

export interface Choice {
  readonly text: string;
  readonly count: number;
}

const fewTexts = 12;

const known = new WeakMap<Lane, readonly Choice[]>();

/** The different texts of a column with their numbers, for a filter with choices. */
export function choicesOf(lane: Lane, locale: string): readonly Choice[] {
  const old = known.get(lane);
  if (old) return old;
  const result = sortChoices(lane, locale);
  known.set(lane, result);
  return result;
}

function sortChoices({ values }: Lane, locale: string): readonly Choice[] {
  const counts = new Map<string, number>();
  for (const value of values) {
    const text = textOf(value);
    counts.set(text, (counts.get(text) ?? 0) + 1);
  }
  const choices = [...counts].map(([text, count]) => ({ text, count }));
  // Nobody sees a list with more, so it needs no order.
  if (choices.length > fewTexts) return choices;
  const compare = comparer(locale);
  return choices.toSorted((a, b) => Number(a.text === '') - Number(b.text === '') || compare(a.text, b.text));
}

/** The kind of filter that fits the column. Few different texts are a list, and else a person types. */
export function filterFor(lane: Lane, choices: readonly Choice[]): 'range' | 'choice' | 'text' {
  const { kind } = lane.reader;
  if (isNumeric(kind) || kind === 'date') return 'range';
  return choices.length <= fewTexts && choices.length < lane.values.length ? 'choice' : 'text';
}
