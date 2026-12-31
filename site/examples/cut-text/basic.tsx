import { Card, CutText, Grid } from '@nodaic/ui';
import type { ReactElement } from 'react';

const branches = ['main', 'feature/keep-the-order-of-a-queue', 'fix/show-the-last-line-of-a-long-report'];

export default function Branches(): ReactElement {
  return (
    <Grid min="xs">
      {branches.map((name) => (
        <Card key={name}>
          <CutText title={name}>{name}</CutText>
        </Card>
      ))}
    </Grid>
  );
}
