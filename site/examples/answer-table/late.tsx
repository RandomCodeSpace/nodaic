import { Prose, ProseTable } from '@nodaic/ui';
import type { AnswerTable } from '@nodaic/table/answer';
import { useEffect, useState, type ReactElement } from 'react';
import { columns, rows } from './files.ts';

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
  const [late, setLate] = useState<{ AnswerTable: typeof AnswerTable }>();
  useEffect(() => {
    void import('@nodaic/table/answer').then(setLate);
  }, []);
  return (
    <Prose>
      <p>The plain table is there at once.</p>
      {late ? <late.AnswerTable caption="Files of the project" columns={columns} rows={rows} /> : <Plain />}
      <p>This text does not move when the code is there.</p>
    </Prose>
  );
}
