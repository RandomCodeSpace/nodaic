import { Group, Heading, Row, RowList, Stack, Text, Workspace } from '@nodaic/ui';
import { useState, type ReactElement } from 'react';
import './workspace.css';

const runs = [
  { id: 'run-1482', name: 'Release 12', state: 'Passed in 4 min 6 s' },
  { id: 'run-1481', name: 'Weekly report', state: 'Failed after 41 s' },
  { id: 'run-1480', name: 'Import customers', state: 'Passed in 12 min' },
] as const;

export default function Runs(): ReactElement {
  const [chosen, setChosen] = useState<(typeof runs)[number]>(runs[0]);
  const [open, setOpen] = useState(false);
  return (
    <Workspace
      className="example-workspace"
      storageKey="example-runs"
      panel={{
        id: chosen.id,
        label: chosen.name,
        open,
        onOpenChange: setOpen,
        content: (
          <Stack padding="m">
            <Group title="Result">
              <Text>{chosen.state}</Text>
            </Group>
          </Stack>
        ),
      }}
    >
      <Stack padding="m" gap="s">
        <Heading level={2} size="m">
          Runs
        </Heading>
        <RowList label="Runs">
          {runs.map((run) => (
            <Row
              key={run.id}
              detail={run.state}
              chosen={open && run === chosen}
              onClick={() => {
                setChosen(run);
                setOpen(true);
              }}
            >
              {run.name}
            </Row>
          ))}
        </RowList>
      </Stack>
    </Workspace>
  );
}
