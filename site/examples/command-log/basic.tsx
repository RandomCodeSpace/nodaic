import { Button, CommandLog, CommandPrompt, PaneFoot, type CommandEntry } from '@nodaic/ui';
import { useState, type ReactElement } from 'react';
import './log.css';

const first: readonly CommandEntry[] = [
  {
    id: '1',
    command: 'pnpm run build',
    output:
      '> notes@2.4.0 build\n\nBuilding the pages…\n\n Pages         │ 214\n Static files  │  41\n\nTotal in 1184 ms',
    result: '1.9 s',
  },
  {
    id: '2',
    command: 'node scripts/contrast.js theme.css theme.dark.css',
    output: 'theme.css: 3 of 3 pairs pass\ntheme.dark.css: the text is 3.98, and needs 4.5',
    state: 'failed',
    result: 'exit 1, 0.3 s',
  },
];

export default function Terminal(): ReactElement {
  const [entries, setEntries] = useState(first);
  const [command, setCommand] = useState('');
  return (
    <div className="example-log">
      <CommandLog
        label="The terminal"
        entries={entries}
        actions={
          <Button variant="quiet" tone="neutral" size="small">
            Add to the message
          </Button>
        }
      />
      <PaneFoot>
        <CommandPrompt
          label="Command"
          placeholder="Command"
          value={command}
          onValueChange={setCommand}
          onRun={(typed) => {
            const id = String(entries.length + 1);
            setEntries([...entries, { id, command: typed, output: `You typed ${typed}`, result: '0.1 s' }]);
            setCommand('');
          }}
        />
      </PaneFoot>
    </div>
  );
}
