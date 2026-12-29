import { Button, Popover, Prose, Stack, Text } from '@nodaic/ui';
import { useState, type ReactElement } from 'react';

export default function Selection(): ReactElement {
  const [range, setRange] = useState<Range | null>(null);
  const [last, setLast] = useState('');
  const read = (): void => {
    const selection = getSelection();
    if (selection && !selection.isCollapsed) setRange(selection.getRangeAt(0).cloneRange());
  };
  const take = (): void => {
    setLast(range?.toString() ?? '');
    setRange(null);
  };
  return (
    <Stack>
      <Prose onPointerUp={read}>
        <p>Select a few words of this sentence with the pointer.</p>
      </Prose>
      <Popover
        anchor={range}
        open={range !== null}
        onOpenChange={() => setRange(null)}
        side="top"
        aria-label="Selected text"
      >
        <Button onClick={take}>Mark the text</Button>
      </Popover>
      <Text tone="neutral">{last ? `You marked: ${last}` : 'You marked nothing.'}</Text>
    </Stack>
  );
}
