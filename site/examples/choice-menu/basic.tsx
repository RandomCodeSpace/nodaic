import { ChoiceButton, ChoiceMenu, FileIcon, Link, Stack } from '@nodaic/ui';
import { useState, type ReactElement } from 'react';
import { groups, names, qualities, type Printer, type Quality } from './printers.tsx';

const papers = [
  { value: 'a4', label: 'A4', hint: 'Default' },
  { value: 'a3', label: 'A3', disabled: true, reason: 'Not in the tray' },
] as const;

export default function PrinterMenu(): ReactElement {
  const [printer, setPrinter] = useState<Printer>('office');
  const [quality, setQuality] = useState<Quality>('normal');
  const [paper, setPaper] = useState<'a4' | 'a3'>('a4');
  return (
    <Stack align="start">
      <ChoiceMenu
        label="Printer"
        searchLabel="Search printers"
        trigger={
          <ChoiceButton icon={<FileIcon />} detail={printer === 'label' ? undefined : quality}>
            {names[printer]}
          </ChoiceButton>
        }
        groups={groups}
        value={printer}
        onValueChange={setPrinter}
        values={(option) =>
          option === 'label'
            ? []
            : [
                { label: 'Quality', value: quality, onValueChange: setQuality, options: qualities },
                ...(option === 'office'
                  ? [{ label: 'Paper', value: paper, onValueChange: setPaper, options: papers }]
                  : []),
              ]
        }
        foot={
          <>
            2 hidden printers <Link href="#printers">Manage</Link>
          </>
        }
      />
    </Stack>
  );
}
