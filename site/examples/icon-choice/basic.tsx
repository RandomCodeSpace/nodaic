import { IconChoice } from '@nodaic/ui';
import type { ReactElement } from 'react';
import { icons } from './icons.tsx';

export default function ListIcon(): ReactElement {
  return (
    <IconChoice
      label="Icon of the list"
      defaultValue="star"
      options={[
        { value: '', label: 'No icon' },
        ...icons.slice(0, 7),
        { value: 'party', label: 'Party', text: '🎉' },
        { value: 'letters', label: 'The letters AB', text: 'AB' },
      ]}
    />
  );
}
