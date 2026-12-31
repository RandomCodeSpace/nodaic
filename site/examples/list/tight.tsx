import { CheckIcon, List, ListItem } from '@nodaic/ui';
import type { ReactElement } from 'react';

const checks = [
  ['Node.js', '24.1.0 is installed. The program needs 22 or newer.'],
  ['Sign-in', 'Signed in as octocat.'],
  ['Disk', '188 GB of 512 GB are free.'],
] as const;

export default function Checks(): ReactElement {
  return (
    <List compact="tight" lines aria-label="Checks that passed">
      {checks.map(([name, text]) => (
        <ListItem key={name} mark={<CheckIcon />} title={name}>
          {text}
        </ListItem>
      ))}
    </List>
  );
}
