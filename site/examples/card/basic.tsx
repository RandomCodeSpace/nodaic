import { Card, Grid, Tag, Text } from '@nodaic/ui';
import type { ReactElement } from 'react';

export default function Services(): ReactElement {
  return (
    <Grid min="s">
      <Card title="Billing" aside={<Tag tone="success">Running</Tag>}>
        <Text>Invoices and payments.</Text>
      </Card>
      <Card title="Search" aside={<Tag tone="warning">Slow</Tag>}>
        <Text>The index of all reports.</Text>
      </Card>
    </Grid>
  );
}
