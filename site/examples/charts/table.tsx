import { chartTable, FreeChart } from '@nodaic/graph/charts';
import { DataTable } from '@nodaic/table';
import { Stack, Switch } from '@nodaic/ui';
import { useState } from 'react';
import { kinds } from './kinds.ts';

const option = kinds['Flow'] ?? {};
const table = chartTable({ option });

export default function AsTable() {
  const [shown, setShown] = useState(false);
  return (
    <Stack>
      {table && (
        <Switch checked={shown} onCheckedChange={setShown}>
          Show the numbers as a table
        </Switch>
      )}
      {table && shown ? (
        <DataTable
          caption="From the visit to the order"
          columns={table.columns}
          rows={table.rows}
          rowKey={({ id }) => id}
        />
      ) : (
        <FreeChart option={option} />
      )}
    </Stack>
  );
}
