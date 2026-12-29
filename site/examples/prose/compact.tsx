import { FileLink, Prose, Stack } from '@nodaic/ui';
import type { ReactElement } from 'react';

export default function Answer(): ReactElement {
  return (
    <Stack gap="m">
      <Prose compact quiet>
        <p>The sign of a credit note is not the same in the two files.</p>
      </Prose>
      <Prose compact>
        <h2>What changed</h2>
        <p>
          The file <FileLink path="src/total.ts" href="#total" /> has <del>two faults</del> one fault.
        </p>
        <ul>
          <li>The sum now leaves out the credit notes.</li>
          <li>The report has a test.</li>
        </ul>
      </Prose>
    </Stack>
  );
}
