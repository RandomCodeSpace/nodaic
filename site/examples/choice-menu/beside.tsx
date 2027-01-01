import {
  AlertIcon,
  Button,
  ChoiceMenu,
  ShieldCheckIcon,
  ShieldIcon,
  Stack,
  type ChoiceMenuSetting,
} from '@nodaic/ui';
import { useMemo, useState, type ReactElement } from 'react';
import { groups, qualities, type Quality } from './printers.tsx';

const access = [
  { value: 'me', label: 'Only me', icon: <ShieldIcon />, iconTone: 'success' },
  { value: 'team', label: 'My team', icon: <ShieldCheckIcon />, iconTone: 'info' },
  { value: 'all', label: 'Everybody', icon: <AlertIcon />, iconTone: 'attention', tone: 'attention' },
] as const;

export default function PrintSettings(): ReactElement {
  const [quality, setQuality] = useState<Quality>('normal');
  const [who, setWho] = useState<(typeof access)[number]['value']>('me');
  const [sides, setSides] = useState(true);
  const settings = useMemo<ChoiceMenuSetting[]>(
    () => [
      {
        label: 'Take the pages',
        hideLabel: true,
        showIcons: true,
        info: 'Who can take the pages out of the printer. For one person, it waits for a card.',
        value: who,
        onValueChange: setWho,
        options: access,
      },
      { label: 'Two sides', beside: true, checked: sides, onCheckedChange: setSides },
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
