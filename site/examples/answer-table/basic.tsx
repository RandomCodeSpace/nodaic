import { Prose } from '@nodaic/ui';
import { AnswerTable } from '@nodaic/table/answer';
import type { ReactElement } from 'react';
import { columns, rows } from './files.ts';

export default function Answer(): ReactElement {
  return (
    <Prose>
      <p>These are the files of the project. Two of them need work.</p>
      <AnswerTable caption="Files of the project" columns={columns} rows={rows} />
      <p>The largest file is the one that nobody uses.</p>
    </Prose>
  );
}
