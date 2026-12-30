import { Prose } from '@nodaic/ui';
import { AnswerTable } from '@nodaic/table/answer';
import type { ReactElement } from 'react';

const rows = Array.from({ length: 240 }, (_, index) => [
  `Invoice ${String(index + 1)}`,
  ['Ada', 'Björn', 'Chloé'][index % 3] ?? '',
  `$${String(((index * 37) % 90) + 10)}`,
  index % 4 === 0 ? 'open' : 'paid',
]);

export default function Invoices(): ReactElement {
  return (
    <Prose>
      <AnswerTable caption="Invoices" columns={['Invoice', 'Customer', 'Amount', 'State']} rows={rows} />
    </Prose>
  );
}
