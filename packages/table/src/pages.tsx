import { ChevronRightIcon, IconButton, Select } from '@nodaic/ui';
import { useId, type ReactElement } from 'react';
import type { TableWords } from './words.tsx';

interface PagesProps {
  /** Page numbers start at one. */
  page: number;
  pageCount: number;
  size: number;
  sizes: readonly number[] | undefined;
  range: string;
  onPage: (page: number) => void;
  onSize: (size: number) => void;
  text: TableWords;
  format: Intl.NumberFormat;
  /** The id of the caption of the table. */
  caption: string;
}

/** The buttons for the pages, and the number of rows on a page. */
export function Pages(props: PagesProps): ReactElement {
  const { page, pageCount, size, sizes, range, onPage, onSize, text, format, caption } = props;
  const id = useId();
  return (
    // Its name also has the name of the table, so that two tables on one page differ.
    <nav id={id} aria-label={text.pages} aria-labelledby={`${id} ${caption}`} className="nd-data-pages nd">
      {sizes ? (
        <Select
          aria-label={text.pageSize}
          title={text.pageSize}
          options={[...new Set([...sizes, size])]
            .toSorted((a, b) => a - b)
            .map((value) => ({ value: String(value), label: format.format(value) }))}
          value={String(size)}
          onValueChange={(value) => {
            onSize(Number(value));
          }}
        />
      ) : null}
      <span className="nd-data-range-text nd">{range}</span>
      <IconButton
        label={text.previousPage}
        disabled={page === 1}
        className="nd-data-back nd"
        onClick={() => {
          onPage(page - 1);
        }}
      >
        <ChevronRightIcon />
      </IconButton>
      <IconButton
        label={text.nextPage}
        disabled={page >= pageCount}
        className="nd-data-next nd"
        onClick={() => {
          onPage(page + 1);
        }}
      >
        <ChevronRightIcon />
      </IconButton>
    </nav>
  );
}
