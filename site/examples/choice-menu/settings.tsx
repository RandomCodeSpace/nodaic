import { AlertIcon, Button, ChoiceMenu, ShieldIcon, Stack, type ChoiceMenuSetting } from '@nodaic/ui';
import { useMemo, useState, type ReactElement } from 'react';
import { groups, qualities, type Quality } from './printers.tsx';

const access = [
  { value: 'me', label: 'Only me', icon: <ShieldIcon /> },
  { value: 'team', label: 'My team' },
  { value: 'all', label: 'Everybody', icon: <AlertIcon />, tone: 'attention' },
] as const;
const notes = {
  me: 'The printer waits for your card.',
  team: 'A person of your team can take the pages.',
  all: 'The pages lie open in the tray.',
};

export default function PrintSettings(): ReactElement {
  const [quality, setQuality] = useState<Quality>('normal');
  const [who, setWho] = useState<keyof typeof notes>('me');
  const [sides, setSides] = useState(true);
  const settings = useMemo<ChoiceMenuSetting[]>(
    () => [
      { label: 'Take the pages', value: who, onValueChange: setWho, options: access, note: notes[who] },
      { text: '2 jobs wait', actions: <Button variant="link">Stop them</Button> },
      { label: 'Two sides', detail: 'uses less paper', checked: sides, onCheckedChange: setSides },
    ],
    [who, sides],
  );
  return (
    <Stack align="start">
      <ChoiceMenu
        label="Print"
        searchLabel="Search printers"
        trigger={<Button>Print</Button>}
        groups={groups}
        defaultValue="office"
        values={(printer) =>
          printer === 'label'
            ? []
            : [{ label: 'Quality', value: quality, onValueChange: setQuality, options: qualities }]
        }
        settings={settings}
      />
    </Stack>
  );
}
