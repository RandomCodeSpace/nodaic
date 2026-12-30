import { Button, ColorChoice, Dialog, DialogClose, Field, IconChoice, Stack, TextInput } from '@nodaic/ui';
import { useState, type ReactElement } from 'react';
import { icons } from './icons.tsx';

const colors = [
  { value: 'blue', label: 'Blue', series: 1 },
  { value: 'orange', label: 'Orange', series: 2 },
  { value: 'green', label: 'Green', series: 3 },
  { value: 'brown', label: 'Brown', series: 4 },
  { value: 'cyan', label: 'Cyan', series: 5 },
  { value: 'pink', label: 'Pink', series: 6 },
] as const;

export default function NewFolder(): ReactElement {
  const [color, setColor] = useState<(typeof colors)[number]['value']>('green');
  return (
    <Dialog
      title="New folder"
      trigger={<Button>New folder</Button>}
      actions={
        <>
          <DialogClose>Cancel</DialogClose>
          <DialogClose variant="primary">Create</DialogClose>
        </>
      }
    >
      <Stack gap="l" align="stretch">
        <Field label="Name">
          <TextInput defaultValue="Holidays" />
        </Field>
        <ColorChoice label="Color" options={colors} value={color} onValueChange={setColor} />
        <IconChoice
          label="Icon"
          defaultValue="sun"
          series={colors.find(({ value }) => value === color)?.series}
          options={[{ value: '', label: 'No icon' }, ...icons]}
        />
      </Stack>
    </Dialog>
  );
}
