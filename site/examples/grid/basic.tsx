import { Grid, Stat } from '@nodaic/ui';
import type { ReactElement } from 'react';

export default function Week(): ReactElement {
  return (
    <Grid min="xs" gap="l">
      <Stat label="Runs" value="148" />
      <Stat label="Failed" value="6" />
      <Stat label="Median time" value="4 min" />
    </Grid>
  );
}
