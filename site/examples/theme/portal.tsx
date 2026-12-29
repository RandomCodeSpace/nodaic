import { HoverCard, Stack, Text, Theme } from '@nodaic/ui';
import type { ReactElement } from 'react';

export default function Hint(): ReactElement {
  return (
    <Theme look="transit" scheme="dark">
      <Stack padding="l" align="start">
        <Text>
          The last run was{' '}
          <HoverCard href="#properties" preview={<Text>Passed in 4 min 6 s</Text>}>
            run 1482
          </HoverCard>
          .
        </Text>
      </Stack>
    </Theme>
  );
}
