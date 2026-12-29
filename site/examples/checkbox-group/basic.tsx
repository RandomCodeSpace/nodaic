import { CheckboxGroup } from '@nodaic/ui';
import { useState, type ReactElement } from 'react';

export default function Backup(): ReactElement {
  const [parts, setParts] = useState<readonly ('files' | 'mail' | 'photos')[]>(['files']);
  return (
    <CheckboxGroup
      label="Back up"
      variant="rows"
      value={parts}
      onValueChange={setParts}
      options={[
        { value: 'files', label: 'Files', help: 'All folders, without the trash', detail: '12 GB' },
        { value: 'mail', label: 'Mail', help: 'The last two years', detail: '3 GB' },
        { value: 'photos', label: 'Photos', detail: '140 GB' },
      ]}
    />
  );
}
