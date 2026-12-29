import { HoverCard, Text, Theme } from '@nodaic/ui';
import type { ReactElement } from 'react';
import './theme.css';

export default function Hint(): ReactElement {
  return (
    <Theme look="transit" scheme="dark" className="example-theme">
      <Text>
        The last run was{' '}
        <HoverCard href="#properties" preview={<Text>Passed in 4 min 6 s</Text>}>
          run 1482
        </HoverCard>
        .
      </Text>
    </Theme>
  );
}
