import { Button, Stack, Text, Theme } from '@nodaic/ui';
import type { ReactElement } from 'react';

export default function Preview(): ReactElement {
  return (
    <Theme look="transit">
      <Stack padding="l" align="start">
        <Text strong>Preview in Transit</Text>
        <Button variant="primary">Publish</Button>
      </Stack>
    </Theme>
  );
}
