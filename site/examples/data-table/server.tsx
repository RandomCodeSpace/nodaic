import { DataTable, saveCsv, toCsv, type DataColumn } from '@nodaic/table';
import { useEffect, useState, type ReactElement } from 'react';
import { columns as all, type Run } from './runs.tsx';
import { askServer, type Question } from './server-runs.ts';

const states = ['Passed', 'Failed', 'Running'].map((state) => ({ value: state, label: state }));

// This server can sort two columns, and filter one.
const columns: readonly DataColumn<Run>[] = all.map((column) =>
  Object.assign({}, column, {
    sortable: column.key === 'id' || column.key === 'seconds',
    ...(column.key === 'state' && { filter: 'choice', options: states }),
  }),
);

const start: Question = { search: '', filters: [], sort: [], page: 1, size: 5 };
const nothing: { rows: readonly Run[]; total: number } = { rows: [], total: 0 };

export default function Server(): ReactElement {
  const [question, setQuestion] = useState(start);
  const [answer, setAnswer] = useState(nothing);
  const [state, setState] = useState<'loading' | 'ready' | 'failed'>('loading');

  // The old rows stay until the new ones are there.
  const ask = (change: Partial<Question>): void => {
    setState('loading');
    setQuestion((old) => ({ ...old, ...change }));
  };

  useEffect(() => {
    // A new question cancels the old one, so a slow old answer never replaces a new one.
    const request = new AbortController();
    const load = async (): Promise<void> => {
      try {
        const next = await askServer(question, request.signal);
        if (request.signal.aborted) return;
        setAnswer(next);
        setState('ready');
      } catch {
        if (!request.signal.aborted) setState('failed');
      }
    };
    void load();
    return () => request.abort();
  }, [question]);

  return (
    <DataTable
      caption="Runs on a server"
      columns={columns}
      rows={answer.rows}
      total={answer.total}
      rowKey={(run) => run.id}
      loading={state === 'loading'}
      error={state === 'failed' ? 'The server did not answer.' : undefined}
      onRetry={() => ask({})}
      searchable
      search={question.search}
      onSearchChange={(search) => ask({ search })}
      filters={question.filters}
      onFiltersChange={(filters) => ask({ filters })}
      sort={question.sort}
      onSortChange={(sort) => ask({ sort: sort.slice(0, 1) })}
      page={question.page}
      onPageChange={(page) => ask({ page })}
      pageSize={question.size}
      pageSizes={[5, 10, 20]}
      onPageSizeChange={(size) => ask({ size })}
      selectable
      onExport={async (shown) => {
        const every = await askServer({ ...question, page: 1, size: answer.total });
        saveCsv(toCsv(shown, every.rows), 'runs.csv');
      }}
    />
  );
}
