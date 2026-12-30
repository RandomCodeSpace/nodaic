import { Button, ScrollArea, Stack, Text } from '@nodaic/ui';
import type { ReactElement } from 'react';

const notes = Array.from({ length: 20 }, (_, at) => `Note ${String(at + 1)}: the copy is complete.`);

export default function Notes(): ReactElement {
  return (
    <Stack>
      <ScrollArea label="Notes" fade>
        <Stack gap="s">
          {notes.map((note) => (
            <Text key={note}>{note}</Text>
          ))}
        </Stack>
      </ScrollArea>
      <Button>Read all notes</Button>
    </Stack>
  );
}
