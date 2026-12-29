import { Heading, Text } from '@nodaic/ui';
import type { ReactElement } from 'react';

export default function Captions(): ReactElement {
  return (
    <>
      <Heading level={3} size="caption">
        Findings
      </Heading>
      <Text>
        <Text as="span" caption>
          Cause
        </Text>{' '}
        The report counts the credit notes two times.
      </Text>
    </>
  );
}
