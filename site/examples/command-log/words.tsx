import { CommandLog } from '@nodaic/ui';
import type { ReactElement } from 'react';
import './log.css';

const output = Array.from({ length: 400 }, (_, at) => `page ${String(at + 601)} of 2000`);

export default function Words(): ReactElement {
  return (
    <div className="example-log">
      <CommandLog
        label="The build"
        entries={[
          {
            id: 'build',
            command: 'pnpm run build',
            output,
            state: 'failed',
            result: '41 s',
            note: 'Earlier output was dropped.',
            problem: 'The connection closed before the command finished.',
          },
        ]}
      />
    </div>
  );
}
