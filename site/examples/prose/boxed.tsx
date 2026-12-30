import { Prose, ProseTable } from '@nodaic/ui';
import type { ReactElement } from 'react';

const plans = [
  ['Free', '200', 'One person, for a test of the product.'],
  ['Team', '3,000', 'Up to 20 persons, with shared projects.'],
  ['Company', '50,000', 'All persons, with a contract and support.'],
];

export default function Plans(): ReactElement {
  return (
    <Prose>
      <p>Each plan has a limit of minutes per month.</p>
      <ProseTable boxed aria-label="Plans">
        <thead>
          <tr>
            <th>Plan</th>
            <th>Minutes</th>
            <th>For</th>
          </tr>
        </thead>
        <tbody>
          {plans.map(([plan, minutes, use]) => (
            <tr key={plan}>
              <td>{plan}</td>
              <td>{minutes}</td>
              <td>{use}</td>
            </tr>
          ))}
        </tbody>
      </ProseTable>
    </Prose>
  );
}
