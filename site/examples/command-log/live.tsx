import { Button, CommandLog, Stack, type CommandLogControl } from '@nodaic/ui';
import { useEffect, useRef, useState, type ReactElement } from 'react';
import './log.css';

const last = 10_000;
const test = (at: number): string => `--- PASS: test ${String(at + 1)} of ${String(last)}`;

export default function Live(): ReactElement {
  const [lines, setLines] = useState<readonly string[]>([]);
  const [runs, setRuns] = useState(false);
  const log = useRef<CommandLogControl>(null);
  useEffect(() => {
    if (!runs) return undefined;
    const timer = setInterval(
      () =>
        setLines((before) => [...before, ...Array.from({ length: 25 }, (_, at) => test(before.length + at))]),
      50,
    );
    return () => clearInterval(timer);
  }, [runs]);
  const isDone = lines.length >= last;
  if (runs && isDone) setRuns(false);
  return (
    <Stack>
      <div className="example-log">
        <CommandLog
          label="The tests"
          control={log}
          entries={[
            {
              id: 'tests',
              command: 'pnpm test --reporter verbose',
              output: lines,
              state: runs ? 'running' : isDone ? 'done' : 'stopped',
              result: `${String(lines.length)} tests`,
            },
          ]}
        />
      </div>
      <Stack direction="row">
        <Button disabled={isDone} onClick={() => setRuns(!runs)}>
          {runs ? 'Stop' : 'Run the tests'}
        </Button>
        <Button onClick={() => log.current?.toEnd()}>Go to the end</Button>
      </Stack>
    </Stack>
  );
}
