import { Card, ChoiceButton, ChoiceMenu, FileIcon, Stack, TextArea } from '@nodaic/ui';
import { useRef, useState, type ReactElement } from 'react';
import { groups, names, type Printer } from './printers.tsx';

export default function NoteToPrint(): ReactElement {
  const field = useRef<HTMLDivElement>(null);
  const [printer, setPrinter] = useState<Printer>('office');
  return (
    <Card ref={field}>
      <Stack gap="s">
        <TextArea
          aria-label="Note"
          defaultValue="The meeting starts at 10. The menu does not cover this text."
        />
        <ChoiceMenu
          anchor={field}
          label="Printer"
          searchLabel="Search printers"
          trigger={
            <ChoiceButton variant="quiet" icon={<FileIcon />}>
              {names[printer]}
            </ChoiceButton>
          }
          groups={groups}
          value={printer}
          onValueChange={setPrinter}
        />
      </Stack>
    </Card>
  );
}
