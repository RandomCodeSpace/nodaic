import { Button, Dot, Row, RowList, Stack, Text } from '@nodaic/ui';
import { useState, type ReactElement } from 'react';

const commands = [
  { id: 'test', name: 'Run the tests', time: '3m', tone: 'work', state: 'Running', line: 'npm test' },
  { id: 'lint', name: 'Look for faults', time: '1m', tone: 'success', state: 'Done', line: 'npm run lint' },
] as const;

const details = (line: string): ReactElement => (
  <Stack gap="s">
    <Text size="s">{line}</Text>
    <Stack direction="row" gap="s">
      <Button size="small">Show the output</Button>
    </Stack>
  </Stack>
);

export default function Commands(): ReactElement {
  const [open, setOpen] = useState<string>('test');
  return (
    <RowList label="Commands">
      {commands.map(({ id, name, time, tone, state, line }) => (
        <Row
          key={id}
          size="small"
          mark={<Dot tone={tone} label={state} />}
          end={time}
          foldPlace="none"
          expanded={open === id}
          onExpandedChange={(expanded) => setOpen(expanded ? id : '')}
          contentOf={() => details(line)}
        >
          {name}
        </Row>
      ))}
    </RowList>
  );
}
