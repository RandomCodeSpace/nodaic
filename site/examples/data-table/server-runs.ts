import type { ColumnFilter, SortedColumn } from '@nodaic/table';
import { runs, type Run } from './runs.tsx';

export interface Question {
  search: string;
  filters: readonly ColumnFilter[];
  sort: readonly SortedColumn[];
  page: number;
  size: number;
}

const names = ['main', 'feat/login', 'fix/search', 'release/2026-12', 'chore/update-dependencies'];
const stored: readonly Run[] = Array.from({ length: 240 }, (_, index) =>
  Object.assign({}, runs[index % 5], {
    id: `#${String(1482 - index)}`,
    branch: names[(index * 7 + Math.floor(index / 5)) % 5],
    seconds: 60 + ((index * 7919) % 400),
  }),
);

/** A made server: it answers after a moment, and it stops when the browser cancels the request. */
export async function askServer(
  { search, filters, sort, page, size }: Question,
  signal?: AbortSignal,
): Promise<{ rows: readonly Run[]; total: number }> {
  await new Promise<void>((resolve, reject) => {
    const timer = setTimeout(resolve, 700);
    signal?.addEventListener('abort', () => {
      clearTimeout(timer);
      reject(new Error('The browser cancelled the request.'));
    });
  });
  const states = filters.find(({ key }) => key === 'state')?.value;
  const order = sort[0];
  const found = stored.filter(
    (run) =>
      `${run.id} ${run.branch}`.toLowerCase().includes(search.trim().toLowerCase()) &&
      (!Array.isArray(states) || states.includes(run.state)),
  );
  if (order) {
    const sign = order.direction === 'ascending' ? 1 : -1;
    found.sort((a, b) => sign * (order.key === 'seconds' ? a.seconds - b.seconds : a.id.localeCompare(b.id)));
  }
  return { rows: found.slice((page - 1) * size, page * size), total: found.length };
}
