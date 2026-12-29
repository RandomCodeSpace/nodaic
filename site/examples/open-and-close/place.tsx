import { BackProvider, Button, Row, RowList, Stack, Text, useBackButton } from '@nodaic/ui';
import { useState, type ReactElement } from 'react';

const settings = [
  { name: 'Sound', text: 'A sound when a run ends.' },
  { name: 'Language', text: 'English' },
];

function Settings(): ReactElement {
  const [name, setName] = useState<string | null>(null);
  const shown = settings.find((setting) => setting.name === name);
  useBackButton(shown !== undefined, () => setName(null));
  if (!shown)
    return (
      <RowList label="Settings">
        {settings.map((setting) => (
          <Row key={setting.name} arrow onClick={() => setName(setting.name)}>
            {setting.name}
          </Row>
        ))}
      </RowList>
    );
  return (
    <Stack align="start">
      <Button onClick={() => setName(null)}>All settings</Button>
      <Text>{shown.text}</Text>
    </Stack>
  );
}

export default function Place(): ReactElement {
  return (
    // `always` is here so that you can try it with a mouse.
    <BackProvider always>
      <Settings />
    </BackProvider>
  );
}
