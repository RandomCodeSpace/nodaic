import { Button, Menu, MenuCheckboxItem, MenuRadioGroup, MenuSeparator, Stack } from '@nodaic/ui';
import { useState, type ReactElement } from 'react';

const plans = [
  { value: 'small', label: 'Small', detail: 'For one person and short tasks', cells: ['4', '20'] },
  {
    value: 'medium',
    label: 'Medium',
    detail: 'For a team. About 0.34 credits for each task of last week.',
    cells: ['12.5', '60'],
  },
  { value: 'large', label: 'Large', detail: 'For long work', cells: ['30', null] },
  { value: 'own', label: 'Your own computer' },
] as const;

export default function Plans(): ReactElement {
  const [plan, setPlan] = useState<(typeof plans)[number]['value']>('medium');
  return (
    <Stack align="start">
      <Menu phone="sheet" title="Computer" trigger={<Button>Select a computer</Button>}>
        <MenuRadioGroup
          label="Computer"
          columns={['Read', 'Write']}
          columnsNote="Credits for each million letters"
          options={plans}
          value={plan}
          onValueChange={setPlan}
        />
        <MenuSeparator />
        <MenuCheckboxItem mark="switch">Work at night</MenuCheckboxItem>
      </Menu>
    </Stack>
  );
}
