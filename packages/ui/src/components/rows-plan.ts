import type { ReactElement } from 'react';
import type { MeterState } from './meters.tsx';
import type { Moment } from './moment.ts';
import type { Tone } from './tone.ts';

/** Some words with a tone, for example a state. */
export interface RowPart {
  text: string;
  tone?: Tone | undefined;
  /** It runs now: a point that stands still is before the words, and their tone is `work`. */
  live?: boolean | undefined;
}

/** The state of a row as an icon. */
export interface RowMark {
  icon: ReactElement;
  tone?: Tone | undefined;
  /** What it says to a screen reader, and in a tooltip. */
  label: string;
}

/** A small sign at the end of a row: an icon, or a few letters such as "+2". */
export type RowSign = Pick<RowMark, 'tone' | 'label'> &
  ({ icon: ReactElement; text?: undefined } | { icon?: undefined; text: string });

/** The mark of a thing, for example a project. It is only decoration, so write the name of the thing too. */
export interface RowTile {
  icon?: ReactElement | undefined;
  /** One or two letters. */
  text?: string | undefined;
  /** The address of a picture. */
  src?: string | undefined;
  /** A color of data. */
  series?: 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | undefined;
}

/** One row, as data. */
export interface RowItem {
  id: string;
  title: string;
  /** What the row belongs to, at the start. */
  tile?: RowTile | undefined;
  /** The state, as an icon at the start. */
  mark?: RowMark | undefined;
  /** Some quiet words beside the title. Without enough room, they go away first. */
  note?: string | undefined;
  /**
   * The second line. The parts have a point between them. Without enough room, a part without a tone is cut, and a state
   * with a tone stays.
   */
  detail?: string | readonly RowPart[] | undefined;
  /** At the end of the first line, for example a count or a state. */
  end?: string | RowPart | undefined;
  /** At the end of the first line: how long ago. The text changes with the clock of the page. */
  since?: Moment | undefined;
  /** At the end of the last line, for example for a draft. */
  signs?: readonly RowSign[] | undefined;
  /** Something that the person did not see yet: a point at the end of the last line. The text says it to a screen reader. */
  fresh?: string | undefined;
  /** A bar below the words with the state of each part. The words must say the same. */
  meter?: { states: readonly MeterState[]; items: readonly string[] } | undefined;
  /** `strong` is for a row that waits for the person, `quiet` for one that is done. */
  look?: 'strong' | 'quiet' | undefined;
  /** The row is a link: a person can open it in a new tab. */
  href?: string | undefined;
  /** The rows below it. The row then opens and closes them. */
  rows?: readonly RowItem[] | undefined;
  /** Are its rows open before the person said something else? In a list with `cards` they are, and else they are not. */
  open?: boolean | undefined;
}

/** Some rows with a title. */
export interface RowSection {
  id: string;
  /** Without words, the rows have no title. */
  title: string;
  rows: readonly RowItem[];
  icon?: ReactElement | undefined;
  /** At the end of the title. */
  count?: string | undefined;
  /** The person can close it. */
  folds?: boolean | undefined;
  /** `tray`: the rows lie on a quiet ground, for example the ones that the person pinned. */
  look?: 'tray' | undefined;
}

/** A title or a row in the page. */
export type RowStop =
  | { key: string; kind: 'head'; section: RowSection; open: boolean; tight: boolean }
  /** `level`: how many rows it is below. */
  | { key: string; kind: 'row'; row: RowItem; level: number; open: boolean | undefined };

/** Rows on a ground of their own. They are one piece, so that the ground has one drawing. */
export interface RowGround {
  key: string;
  kind: 'card' | 'tray';
  pieces: readonly RowPiece[];
  /** What is before it leaves the space for both. It is the same for a title. */
  tight: boolean;
}

export type RowPiece = RowStop | RowGround;

/** The names of what the person closed or opened. It is always the opposite of the start. */
export type RowFolds = ReadonlySet<string>;

export interface RowPlan {
  /** What the list draws. */
  pieces: readonly RowPiece[];
  /** All titles and rows in their order, with the piece that they are in. */
  stops: readonly { stop: RowStop; piece: string }[];
}

/** The key of the title of a section. A row can have the same id. */
export const headKey = (id: string): string => ` ${id}`;

/** The rows and titles without what is closed. The pieces of the last plan stay the same objects. */
export function rowPlanner(): (sections: readonly RowSection[], folds: RowFolds, cards: boolean) => RowPlan {
  let last = new Map<string, RowPiece>();
  return (sections, folds, cards) => {
    const now = new Map<string, RowPiece>();
    const stops: { stop: RowStop; piece: string }[] = [];
    /** The ground around all that comes now. */
    let around: string | undefined;
    const keep = <Piece extends RowPiece>(piece: Piece): Piece => {
      const old = last.get(piece.key);
      // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- the same kind
      const own = old && samePiece(old, piece) ? (old as Piece) : piece;
      now.set(own.key, own);
      return own;
    };
    const addStop = (to: RowPiece[], stop: RowStop): void => {
      const own = keep(stop);
      to.push(own);
      stops.push({ stop: own, piece: around ?? own.key });
    };
    const addGround = (
      to: RowPiece[],
      key: string,
      kind: RowGround['kind'],
      fill: (own: RowPiece[]) => void,
    ): void => {
      const own: RowPiece[] = [];
      const before = around;
      around ??= key;
      fill(own);
      around = before;
      const above = to.at(-1)?.kind;
      to.push(keep({ key, kind, pieces: own, tight: above === 'card' }));
    };
    const addRows = (to: RowPiece[], rows: readonly RowItem[], level: number): void => {
      for (const row of rows) {
        const open = row.rows ? folds.has(row.id) !== (row.open ?? cards) : undefined;
        const fill = (own: RowPiece[]): void => {
          addStop(own, { key: row.id, kind: 'row', row, level, open });
          if (open && row.rows) addRows(own, row.rows, level + 1);
        };
        if (cards && level === 0 && row.rows) addGround(to, `${row.id} card`, 'card', fill);
        else fill(to);
      }
    };
    const pieces: RowPiece[] = [];
    for (const section of sections) {
      const key = headKey(section.id);
      const open = !folds.has(key);
      const fill = (own: RowPiece[]): void => {
        if (section.title !== '') {
          const above = own.at(-1)?.kind;
          addStop(own, { key, kind: 'head', section, open, tight: above === undefined || above === 'tray' });
        }
        if (open) addRows(own, section.rows, 0);
      };
      if (section.look !== 'tray') fill(pieces);
      else if (section.rows.length > 0) addGround(pieces, `${key} tray`, 'tray', fill);
    }
    last = now;
    return { pieces, stops };
  };
}

function samePiece(one: RowPiece, two: RowPiece): boolean {
  if (one.kind === 'head')
    return (
      two.kind === 'head' && one.open === two.open && one.tight === two.tight && one.section === two.section
    );
  if (one.kind === 'row')
    return two.kind === 'row' && one.open === two.open && one.row === two.row && one.level === two.level;
  return (
    one.kind === two.kind &&
    'pieces' in two &&
    one.tight === two.tight &&
    one.pieces.length === two.pieces.length &&
    one.pieces.every((piece, at) => piece === two.pieces[at])
  );
}

/** The row that stands for this one: itself, or the closed row that has it below. */
export function shownRow(
  sections: readonly RowSection[],
  stops: ReadonlySet<string>,
  id: string,
): string | undefined {
  const find = (rows: readonly RowItem[], holder: string | undefined): string | undefined => {
    for (const row of rows) {
      const own = stops.has(row.id) ? row.id : holder;
      if (row.id === id) return own;
      const found = row.rows && find(row.rows, own);
      if (found !== undefined) return found;
    }
    return undefined;
  };
  if (stops.has(id)) return id;
  for (const { rows } of sections) {
    const found = find(rows, undefined);
    if (found !== undefined) return found;
  }
  return undefined;
}

/**
 * The place of the row that starts with these letters, after the present one. The same letter again goes to the next row
 * with it. Without such a row, it is the present one.
 */
export function rowByLetters(stops: RowPlan['stops'], at: number, letters: string): number {
  const text = letters.toLocaleLowerCase();
  const isOne = text === text.charAt(0).repeat(text.length);
  const start = isOne ? text.charAt(0) : text;
  const from = isOne ? at + 1 : at;
  for (let step = 0; step < stops.length; step += 1) {
    const place = (from + step) % stops.length;
    const stop = stops[place]?.stop;
    if (stop?.kind === 'row' && stop.row.title.toLocaleLowerCase().startsWith(start)) return place;
  }
  return at;
}
