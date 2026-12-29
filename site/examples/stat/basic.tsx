import { Grid, Stat } from '@nodaic/ui';
import type { ReactElement } from 'react';

export default function Month(): ReactElement {
  return (
    <Grid min="s" gap="l">
      <Stat label="Revenue in December" value="48,200 EUR" />
      <Stat label="Open invoices" value="7" />
    </Grid>
  );
}
