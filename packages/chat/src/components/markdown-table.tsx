'use client';

import { ProseTable } from '@nodaic/ui';
import { useLayoutEffect } from '@nodaic/ui/internal';
import { useMemo, useRef, type ReactElement, type RefObject } from 'react';
import { late } from './late.ts';
import type { MarkdownCell, MarkdownTableProps } from './markdown-rules.tsx';

const tables = late(() => import('./markdown-data.tsx'));

/** From this number of rows on, the table shows 50 at a time. The plain one before it shows the same. */
const manyRows = 100;
const pageRows = 50;

interface Place {
  left: number;
  top: number;
}
/** Where the reader is in the box of a plain table that gives its place to a table of data */
type Kept = RefObject<Place | undefined>;

function PlainTable({ head, rows, align, growing, kept }: MarkdownTableProps & { kept: Kept }): ReactElement {
  const table = useRef<HTMLTableElement>(null);
  useLayoutEffect(() => {
    const box = table.current?.parentElement;
    return () => {
      // Only a box with a tab stop has something to scroll, and a look at its place costs a layout.
      if (box?.hasAttribute('tabindex')) kept.current = { left: box.scrollLeft, top: box.scrollTop };
    };
  }, [kept]);
  const isLost = tables.useLost();
  const shown = growing || isLost || rows.length < manyRows ? rows : rows.slice(0, pageRows);
  const row = (cells: readonly MarkdownCell[], Cell: 'th' | 'td', place: number): ReactElement => (
    <tr key={place}>
      {cells.map(({ node }, at) => (
        // oxlint-disable-next-line react/no-array-index-key -- a cell is identified by its column
        <Cell key={at} data-align={align[at]}>
          {node}
        </Cell>
      ))}
    </tr>
  );
  return (
    <ProseTable ref={table} boxed>
      <thead>{row(head, 'th', 0)}</thead>
      {rows.length > 0 ? <tbody>{shown.map((cells, at) => row(cells, 'td', at))}</tbody> : null}
    </ProseTable>
  );
}

/** A table of the text. When it is complete, it can show its data: states, bars, a sort and a filter. */
export function MarkdownTable(props: MarkdownTableProps): ReactElement {
  const loaded = tables.use(!props.growing && props.rows.length > 1);
  const kept: Kept = useRef<Place>(undefined);
  const box = useRef<HTMLTableElement>(null);
  const { head, rows, align } = props;
  const data = useMemo(() => loaded?.tableOf(head, rows, align), [loaded, head, rows, align]);
  const isData = data !== undefined;
  useLayoutEffect(() => {
    const element = box.current?.parentElement;
    const place = kept.current;
    if (!isData || !element || !place) return;
    element.scrollLeft = place.left;
    element.scrollTop = place.top;
  }, [isData]);
  return loaded && data ? <loaded.AnswerTable ref={box} {...data} /> : <PlainTable {...props} kept={kept} />;
}
