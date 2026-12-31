import { Button, RailButton, Row, RowList, Spacer, Stack, Text, ToggleButton, Workspace } from '@nodaic/ui';
import { useState, type ReactElement } from 'react';
import './workspace.css';

const reports = ['May', 'June', 'July'];

function Report({ name }: { name: string }): ReactElement {
  const [open, setOpen] = useState(true);
  const [full, setFull] = useState(true);
  return (
    <Workspace
      panel={{
        id: 'example-numbers',
        label: `Numbers of ${name}`,
        open,
        onOpenChange: setOpen,
        expanded: full && 'content',
        header: (
          <Stack direction="row" align="center" gap="xs" padding="xs">
            <Text as="span" strong>
              Numbers of {name}
            </Text>
            <Spacer />
            <ToggleButton size="small" pressed={full} onPressedChange={setFull}>
              Full width
            </ToggleButton>
            <Button size="small" onClick={() => setOpen(false)}>
              Close
            </Button>
          </Stack>
        ),
        content: (
          <Stack padding="m">
            <Text>The team closed 14 tasks in {name}.</Text>
          </Stack>
        ),
      }}
    >
      <Stack padding="m" gap="s" align="start">
        <RailButton />
        <Text>The report for {name}</Text>
        <Button onClick={() => setOpen(true)}>Numbers</Button>
      </Stack>
    </Workspace>
  );
}

export default function Reports(): ReactElement {
  const [shown, setShown] = useState('May');
  return (
    <Workspace
      className="example-workspace"
      sidebar={{
        label: 'Reports',
        rail: <RailButton />,
        content: (
          <Stack padding="s" gap="s">
            <RailButton />
            <RowList label="Reports">
              {reports.map((name) => (
                <Row key={name} chosen={name === shown} onClick={() => setShown(name)}>
                  {name}
                </Row>
              ))}
            </RowList>
          </Stack>
        ),
      }}
    >
      <div className="example-document">
        <Report name={shown} />
      </div>
    </Workspace>
  );
}
