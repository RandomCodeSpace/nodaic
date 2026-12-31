import { CheckIcon, ChoiceButton, FileIcon, RepeatIcon, Stack, type ChoiceMark } from '@nodaic/ui';
import type { ReactElement } from 'react';

const card: ChoiceMark = { shape: 'shield', tone: 'success', icon: <CheckIcon />, label: 'Needs your card' };
const open: ChoiceMark = { shape: 'shield', tone: 'attention', icon: '!', label: 'Open for everybody' };
const again: ChoiceMark = { shape: 'circle', tone: 'info', icon: <RepeatIcon />, label: 'Prints each day' };

export default function PrinterButtons(): ReactElement {
  return (
    <Stack direction="row" gap="s" wrap>
      <ChoiceButton icon={<FileIcon />} marks={[card]} detail="A4">
        Office printer
      </ChoiceButton>
      <ChoiceButton round icon={<FileIcon />} marks={[open, again]} detail="Best">
        Photo printer
      </ChoiceButton>
      <ChoiceButton variant="quiet" icon={<FileIcon />} marks={[again]}>
        Label printer
      </ChoiceButton>
    </Stack>
  );
}
