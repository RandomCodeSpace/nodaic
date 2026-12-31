import { Button, ColorChoice, Dialog, DialogClose, Field, IconChoice, Stack, TextInput } from '@nodaic/ui';
import type { ReactElement } from 'react';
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
        <ColorChoice label="Color" options={colors} defaultValue="green" />
        <IconChoice label="Icon" defaultValue="sun" options={[{ value: '', label: 'No icon' }, ...icons]} />
      </Stack>
    </Dialog>
  );
}
