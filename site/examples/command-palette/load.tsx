import { CommandPalette, type Command } from '@nodaic/ui';
import { useState, type ReactElement } from 'react';

function load(): Promise<readonly Command[]> {
  return new Promise((resolve) => {
    setTimeout(() => resolve([{ id: 'open', label: 'Open billing-service', run: () => {} }]), 500);
  });
}

export default function Projects(): ReactElement {
  const [options] = useState(load);
  return <CommandPalette label="Find a project" shortcut={false} options={options} />;
}
