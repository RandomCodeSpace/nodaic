import type { ReactElement } from 'react';
import type { Moment } from './moment.ts';
import type { Tone } from './tone.ts';

/** Some words with a tone, for example a state. */
export interface RowPart {
  text: string;
  tone?: Tone | undefined;
}

/** One row, as data. */
export interface RowItem {
  id: string;
  title: string;
  /** The state, as an icon at the start. `label` says it to a screen reader. */
  mark?: { icon: ReactElement; tone?: Tone | undefined; label: string } | undefined;
  /** The second line. */
  detail?: string | readonly RowPart[] | undefined;
  /** At the end of the first line, for example a count. */
  end?: string | undefined;
  /** At the end of the first line: how long ago. The text changes with the clock of the page. */
  since?: Moment | undefined;
  /** `strong` is for a row that waits for the person, `quiet` for one that is done. */
  look?: 'strong' | 'quiet' | undefined;
  /** The row is a link: a person can open it in a new tab. */
  href?: string | undefined;
  /** The rows below it. The row then opens and closes them. */
  rows?: readonly RowItem[] | undefined;
}

/** Some rows with a title. */
export interface RowSection {
  id: string;
  title: string;
  rows: readonly RowItem[];
  /** Beside the title. Without it, the number of rows. */
  count?: string | undefined;
  /** The person can close it. */
  folds?: boolean | undefined;
}

export type RowPiece =
  | { key: string; kind: 'head'; section: RowSection; open: boolean }
  | { key: string; kind: 'row'; row: RowItem; level: number; open: boolean | undefined };

/** The names of what is closed and open. The usual state is: sections are open, and rows are closed. */
export type RowFolds = ReadonlySet<string>;

/** The rows and titles as one flat list, without what is closed. The pieces of the last plan stay the same objects. */
export function rowPlanner(): (sections: readonly RowSection[], folds: RowFolds) => readonly RowPiece[] {
  let last = new Map<string, RowPiece>();
  return (sections, folds) => {
    const now = new Map<string, RowPiece>();
    const add = (piece: RowPiece): void => {
      const old = last.get(piece.key);
      now.set(piece.key, old && samePiece(old, piece) ? old : piece);
    };
    const addRows = (rows: readonly RowItem[], level: number): void => {
      for (const row of rows) {
        const open = row.rows ? folds.has(row.id) : undefined;
        add({ key: row.id, kind: 'row', row, level, open });
        if (open && row.rows) addRows(row.rows, level + 1);
      }
    };
    for (const section of sections) {
      const key = headKey(section.id);
      const open = !folds.has(key);
      // A list without sections is one section without a title.
      if (section.title !== '') add({ key, kind: 'head', section, open });
      if (open) addRows(section.rows, 0);
    }
    last = now;
    return [...now.values()];
  };
}

/** The key of the title of a section. A row can have the same id. */
export const headKey = (id: string): string => ` ${id}`;

function samePiece(one: RowPiece, two: RowPiece): boolean {
  if (one.open !== two.open) return false;
  if (one.kind === 'head') return two.kind === 'head' && one.section === two.section;
  return two.kind === 'row' && one.row === two.row && one.level === two.level;
}
