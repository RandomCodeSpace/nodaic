import { StopTrack } from '@nodaic/ui';
import { useState, type ReactElement } from 'react';

const levels = [
  { value: 'low', label: 'Low' },
  { value: 'medium', label: 'Medium' },
  { value: 'high', label: 'High' },
  { value: 'highest', label: 'Highest', disabled: true, reason: 'This computer has too little memory.' },
] as const;

export default function Quality(): ReactElement {
  const [level, setLevel] = useState<(typeof levels)[number]['value']>('high');
  return (
    <StopTrack
      label="Quality of the picture"
      options={levels}
      value={level}
      onValueChange={setLevel}
      action={{ label: 'Default', onClick: () => setLevel('medium') }}
    />
  );
}
