// The table of data. A page loads it with the first table of a text, see `markdown-table.tsx`.
import { showsOf, type AnswerHead, type AnswerText } from '@nodaic/table/answer';
import type { MarkdownCell, MarkdownTableProps } from './markdown-rules.tsx';

export { AnswerTable } from '@nodaic/table/answer';

/** A table with more rows has a sort, a filter and groups. */
const fewRows = 7;

interface TableData {
  caption: string;
  columns: readonly AnswerHead[];
  rows: readonly (readonly AnswerText[])[];
  controls: boolean;
}

/** The properties of the table of data, or nothing if the plain table shows all of it. */
export function tableOf(
  head: readonly MarkdownCell[],
  rows: readonly (readonly MarkdownCell[])[],
  align: MarkdownTableProps['align'],
): TableData | undefined {
  const names = head.map(({ text }) => text);
  const shows = showsOf(
    names,
    rows.map((row) => row.map(({ text }) => text)),
  ).map((show, at) =>
    // A state takes the place of the content of its cell, so this must be only a text.
    show === 'state' && !rows.every((row) => typeof (row[at]?.node ?? '') === 'string') ? undefined : show,
  );
  const controls = rows.length > fewRows;
  if (!controls && shows.every((show) => show === undefined)) return undefined;
  return {
    caption: names.filter(Boolean).slice(0, 3).join(', '),
    columns: head.map((cell, at) => {
      const side = align[at];
      return { header: cell, ...(side && { align: side }), ...(shows[at] && { show: shows[at] }) };
    }),
    rows,
    controls,
  };
}
