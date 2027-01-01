import type { ReactElement } from 'react';
import type { MeterState } from './meters.tsx';
import type { Moment } from './moment.ts';
import type { Tone } from './tone.ts';

/** What is with a row now, for example what it waits for. A point in the color of the tone stands before it. */
export interface RowState {
  /** `work` runs now, and `attention` waits for the person. */
  tone: Extract<Tone, 'work' | 'attention' | 'danger' | 'success'>;
  /** The state in one or two words, for example "Needs an answer". */
  label: string;
  /** What the row shows in place of the label, for example the question. A screen reader says both. */
  text?: string | undefined;
  /** Quiet words after it, for example the command that runs. */
  more?: string | undefined;
}

/** A small sign at the end of a row: an icon, or a few letters such as "+2". The label says what it means. */
export type RowSign = { label: string } & (
  | { icon: ReactElement; text?: undefined }
  | { icon?: undefined; text: string }
);

/** The mark of a thing that the row belongs to, for example a project. */
export interface RowTile {
  icon?: ReactElement | undefined;
  /** One or two letters. */
  text?: string | undefined;
  /** The address of a picture. */
  src?: string | undefined;
  /** A color of data. */
  series?: 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | undefined;
  /** The name of the thing, if the row does not say it. It is in a tooltip, and a screen reader says it. */
  label?: string | undefined;
}

/** A small point in the color of its tone, for rows that need no `tile`. */
export interface RowPoint {
  tone: RowState['tone'] | 'neutral';
  /** What the point says, for example "Works". It is in a tooltip, and a screen reader says it. */
  label: string;
}

/** Some words of a line that are not quiet. */
export interface RowWords {
  text: string;
  /** `added` and `removed` are for the numbers of a change. */
  tone?: RowState['tone'] | 'added' | 'removed' | undefined;
  /** What a person must read first. */
  strong?: boolean | undefined;
  /** A command or a path. It goes from left to right. */
  code?: boolean | undefined;
}

/** One line. Its parts stand together as you write them, so a part has its own spaces. */
export type RowLine = string | readonly (string | RowWords)[];

/** What a row says over the width of the page, in a list with `wide`. */
export interface RowWide {
  /** A line that is alone can use the place of both. A row in a card has only the first one. */
  lines?: readonly [RowLine] | readonly [RowLine, RowLine] | undefined;
  /** A few words at the end of the page, for example the number of changed lines, and the number of files below it. */
  end?: readonly [RowLine] | readonly [RowLine, RowLine] | undefined;
}

/** One row, as data. */
export interface RowItem {
  id: string;
  title: string;
  /** At the start. */
  tile?: RowTile | undefined;
  /** At the start, in place of the `tile`. The `state` of this row then has no point of its own. */
  point?: RowPoint | undefined;
  /** Quiet words in the second line, for example the name of the project. A `state` takes their place. */
  detail?: string | undefined;
  state?: RowState | undefined;
  /** At the end of the first line, for example a count. */
  end?: string | undefined;
  /** At the end of the first line: how long ago. The text changes with the clock of the page. */
  since?: Moment | undefined;
  /** A small bar at the end of the last line with a part for each item, and its words, for example "3 of 8". */
  meter?: { states: readonly MeterState[]; items: readonly string[]; text?: string | undefined } | undefined;
  /** At the end of the last line. */
  signs?: readonly RowSign[] | undefined;
  /** What stands beside the row in a list with `wide`. A row that has it is always 52 px high, so it keeps its place. */
  wide?: RowWide | undefined;
  /** The title of a row that is new, or that waits for the person, is heavier. */
  strong?: boolean | undefined;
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
  /** The color of the `count`, if it says that rows wait for the person or work now. Its words must say it too. */
  countTone?: 'attention' | 'work' | undefined;
  /**
   * Your own button at the end of the title, for example a `Menu` with "⋯". A press on it does not close the section. With the
   * keyboard, Tab goes from the title to it. It needs a name of its own.
   */
  action?: ReactElement | undefined;
  /** The person can close it. */
  folds?: boolean | undefined;
  /** Is it open before the person said something else? Without a value, it is. */
  open?: boolean | undefined;
  /**
   * `tray`: the rows lie on a quiet ground, for example the ones that the person pinned. `card`: one card for a thing with a
   * name, for example a group, with a line between its rows. A row without a second line is then 36 px high.
   */
  look?: 'tray' | 'card' | undefined;
}

/** A title or a row in the page. */
export type RowStop =
  | { key: string; kind: 'head'; section: RowSection; open: boolean; tight: boolean }
  /** `level`: how many rows it is below. */
  | { key: string; kind: 'row'; row: RowItem; level: number; open: boolean | undefined };

/** Rows on a ground of their own. They are one piece, so that the ground has one drawing. */
export interface RowGround {
  key: string;
  /** `card` is a row with the rows below it, and `group` is a section with the look of a card. */
  kind: 'card' | 'tray' | 'group';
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

const grounds: Partial<Record<string, RowGround['kind']>> = { tray: 'tray', card: 'group' };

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
    const addRows = (to: RowPiece[], rows: readonly RowItem[], level: number, makesCards: boolean): void => {
      for (const row of rows) {
        const open = row.rows ? folds.has(row.id) !== (row.open ?? cards) : undefined;
        const fill = (own: RowPiece[]): void => {
          addStop(own, { key: row.id, kind: 'row', row, level, open });
          if (open && row.rows) addRows(own, row.rows, level + 1, makesCards);
        };
        if (makesCards && level === 0 && row.rows) addGround(to, `${row.id} card`, 'card', fill);
        else fill(to);
      }
    };
    const pieces: RowPiece[] = [];
    for (const section of sections) {
      const key = headKey(section.id);
      const open = folds.has(key) !== (section.open ?? true);
      const fill = (own: RowPiece[]): void => {
        if (section.title !== '') {
          const above = own.at(-1)?.kind;
          addStop(own, { key, kind: 'head', section, open, tight: above === undefined || above === 'tray' });
        }
        // A card has no card in it: there, rows below a row are a tree.
        if (open) addRows(own, section.rows, 0, cards && section.look !== 'card');
      };
      const kind = section.look && grounds[section.look];
      if (!kind) fill(pieces);
      else if (section.rows.length > 0) addGround(pieces, `${key} ${kind}`, kind, fill);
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
