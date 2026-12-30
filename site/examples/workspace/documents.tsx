import { Button, RailButton, Row, RowList, Stack, Text, Workspace } from '@nodaic/ui';
import { useState, type ReactElement } from 'react';
import './workspace.css';

const documents = [
  { id: 'example-report', name: 'Report', text: 'The team closed 14 tasks this week.' },
  { id: 'example-plan', name: 'Plan', text: 'The next release comes in May.' },
] as const;

function Document({ id, name, text }: (typeof documents)[number]): ReactElement {
  const [open, setOpen] = useState(false);
  return (
    <Workspace
      panel={{
        id,
        label: `Notes for ${name}`,
        open,
        onOpenChange: setOpen,
        content: (
          <Stack padding="m">
            <Text>Ada read it today.</Text>
          </Stack>
        ),
      }}
    >
      <Stack padding="m" gap="s" align="start">
        <RailButton />
        <Text>{text}</Text>
        <Button onClick={() => setOpen(true)}>Notes</Button>
      </Stack>
    </Workspace>
  );
}

export default function Documents(): ReactElement {
  const [shown, setShown] = useState<(typeof documents)[number]['id']>('example-report');
  return (
    <Workspace
      className="example-workspace"
      sidebar={{
        label: 'Documents',
        rail: <RailButton />,
        content: (
          <Stack padding="s" gap="s">
            <Stack direction="row" align="center" justify="between">
              <Text as="span" strong>
                Documents
              </Text>
              <RailButton />
            </Stack>
            <RowList label="Documents">
              {documents.map(({ id, name }) => (
                <Row key={id} chosen={id === shown} onClick={() => setShown(id)}>
                  {name}
                </Row>
              ))}
            </RowList>
          </Stack>
        ),
      }}
    >
      {documents.map((document) => (
        <div key={document.id} className="example-document" hidden={document.id !== shown}>
          <Document {...document} />
        </div>
      ))}
    </Workspace>
  );
}
