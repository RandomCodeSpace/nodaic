import { Button, Popover, Stack, Text, TextInput } from '@nodaic/ui';
import { useState, type ReactElement } from 'react';

export default function NewTag(): ReactElement {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState('');
  const [tags, setTags] = useState<readonly string[]>([]);
  const add = (): void => {
    setTags([...tags, name]);
    setOpen(false);
  };
  return (
    <Stack align="start" gap="s">
      <Popover
        trigger={<Button>New tag</Button>}
        open={open}
        onOpenChange={(next) => {
          setOpen(next);
          setName('');
        }}
        title="New tag"
        finalFocus={() => document.querySelector<HTMLElement>('[data-tag]:last-of-type')}
      >
        <TextInput aria-label="Name" value={name} onChange={(event) => setName(event.currentTarget.value)} />
        <Button onClick={add}>Add</Button>
      </Popover>
      <Text tone="neutral">The focus goes to the new tag.</Text>
      <Stack direction="row" gap="s">
        {tags.map((tag, index) => (
          <Button key={`${tag}${String(index)}`} data-tag>
            {tag || 'No name'}
          </Button>
        ))}
      </Stack>
    </Stack>
  );
}
