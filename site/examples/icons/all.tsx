import * as nodaic from '@nodaic/ui';
import { Grid, Stack } from '@nodaic/ui';
import type { ComponentType, ReactElement } from 'react';
import './all.css';

// The list comes from the exports of the package, so a new icon is here too.
function isIcon(entry: [string, unknown]): entry is [string, ComponentType] {
  return entry[0].endsWith('Icon');
}

// The server and the browser list the exports in a different order, so sort them.
const icons = Object.entries<unknown>(nodaic)
  .filter(isIcon)
  .toSorted(([a], [b]) => a.localeCompare(b));

export default function AllIcons(): ReactElement {
  return (
    <Grid min="xs">
      {icons.map(([name, Icon]) => (
        <Stack key={name} gap="s" align="center" className="example-icon">
          <Icon />
          {name}
        </Stack>
      ))}
    </Grid>
  );
}
