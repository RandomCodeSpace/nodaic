import { Button, Card, Dialog, Heading, Row, RowList, Spacer, Stack, Switch } from '@nodaic/ui';
import { useState, type ReactElement } from 'react';
import './plain.css';

const pages = {
  General: ['Open the last project', 'Show hidden files', 'Check for new versions'],
  Notices: ['When a run fails', 'When a run passes', 'When a user joins'],
  Privacy: ['Send reports of errors', 'Keep the history'],
};
const names = ['General', 'Notices', 'Privacy'] as const;

export default function Settings(): ReactElement {
  const [page, setPage] = useState<(typeof names)[number]>('General');
  return (
    <Stack align="start">
      <Dialog trigger={<Button>Settings</Button>} header={false} size="large" aria-label="Settings">
        {(close) => (
          <>
            <Stack direction="row" align="center" padding="l">
              <Heading level={2} size="m">
                Settings
              </Heading>
              <Spacer />
              {close}
            </Stack>
            <div className="example-settings">
              <Stack padding="s">
                <RowList label="Pages">
                  {names.map((name) => (
                    <Row key={name} chosen={name === page} onClick={() => setPage(name)}>
                      {name}
                    </Row>
                  ))}
                </RowList>
              </Stack>
              <Stack key={page} padding="l">
                <Card title={page}>
                  <Stack gap="s">
                    {pages[page].map((label) => (
                      <Switch key={label}>{label}</Switch>
                    ))}
                  </Stack>
                </Card>
              </Stack>
            </div>
          </>
        )}
      </Dialog>
    </Stack>
  );
}
