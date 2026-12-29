import { Grid, Note } from '@nodaic/ui';
import type { ReactElement } from 'react';

export default function Notices(): ReactElement {
  return (
    <Grid min="m">
      <Note tone="success" title="Backups">
        The last copy was 2 hours ago.
      </Note>
      <Note tone="warning" title="Certificate">
        The certificate ends in 9 days.
      </Note>
    </Grid>
  );
}
