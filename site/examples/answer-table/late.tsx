import { Prose, ProseTable } from '@nodaic/ui';
import { lazy, Suspense, type ReactElement } from 'react';
import { columns, rows } from './files.ts';

const AnswerTable = lazy(async () => {
  const { AnswerTable: Table } = await import('@nodaic/table/answer');
  return { default: Table };
});

function Plain(): ReactElement {
  return (
    <ProseTable boxed>
      <thead>
        <tr>
          {columns.map((column) => (
            <th key={column}>{column}</th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((cells) => (
          <tr key={cells[0]}>
            {cells.map((cell, index) => (
              <td key={columns[index]}>{cell}</td>
            ))}
          </tr>
        ))}
      </tbody>
    </ProseTable>
  );
}

export default function Answer(): ReactElement {
  return (
    <Prose>
      <p>The plain table is there at once.</p>
      <Suspense fallback={<Plain />}>
        <AnswerTable caption="Files of the project" columns={columns} rows={rows} />
      </Suspense>
      <p>This text does not move when the code is there.</p>
    </Prose>
  );
}
