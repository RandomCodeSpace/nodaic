import { DataTable } from '@nodaic/table';
import { Button, Stack } from '@nodaic/ui';
import { useEffect, useState, type ReactElement } from 'react';
import { columns, runs, type Run } from './runs.tsx';

const none: readonly Run[] = [];

export default function Load(): ReactElement {
  // The first request of this example fails.
  const [request, setRequest] = useState({ attempt: 1 });
  const [rows, setRows] = useState(none);
  const [state, setState] = useState<'loading' | 'ready' | 'failed'>('loading');

  useEffect(() => {
    const timer = setTimeout(() => {
      if (request.attempt === 1) setState('failed');
      else {
        setRows(runs);
        setState('ready');
      }
    }, 1200);
    return () => clearTimeout(timer);
  }, [request]);

  return (
    <Stack align="stretch">
      <DataTable
        caption="Runs from the server"
        columns={columns}
        rows={rows}
        rowKey={(run) => run.id}
        loading={state === 'loading'}
        error={state === 'failed' ? 'The server did not answer.' : undefined}
        onRetry={() => {
          setState('loading');
          setRequest({ attempt: request.attempt + 1 });
        }}
        pageSize={5}
      />
      <div>
        <Button
          onClick={() => {
            setRows(none);
            setState('loading');
            setRequest({ attempt: 1 });
          }}
        >
          Start again
        </Button>
      </div>
    </Stack>
  );
}
