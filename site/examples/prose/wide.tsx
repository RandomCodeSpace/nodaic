import { Prose, ProseTable } from '@nodaic/ui';
import type { ReactElement } from 'react';

const names = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
];

export default function Year(): ReactElement {
  return (
    <Prose>
      <ProseTable aria-label="Invoices of each month">
        <thead>
          <tr>
            {names.map((name) => (
              <th key={name}>{name}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          <tr>
            {names.map((name, index) => (
              <td key={name}>{1200 + index * 7}</td>
            ))}
          </tr>
        </tbody>
      </ProseTable>
    </Prose>
  );
}
