import { Grid, Stat } from '@nodaic/ui';
import type { ReactElement } from 'react';

export default function Quality(): ReactElement {
  return (
    <Grid min="xs" gap="l">
      <Stat label="Runs that passed" value="96%" change="3% from last week" direction="up" tone="success" />
      <Stat label="Median time" value="4 min" change="40 s from last week" direction="up" tone="danger" />
    </Grid>
  );
}
