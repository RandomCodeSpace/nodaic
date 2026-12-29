import { Prose } from '@nodaic/ui';
import type { ReactElement } from 'react';

export default function Limits(): ReactElement {
  return (
    <Prose>
      <p>Each plan has a limit of minutes per month.</p>
      <table>
        <thead>
          <tr>
            <th>Plan</th>
            <th>Minutes</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td>Free</td>
            <td>200</td>
          </tr>
          <tr>
            <td>Team</td>
            <td>3,000</td>
          </tr>
        </tbody>
      </table>
    </Prose>
  );
}
