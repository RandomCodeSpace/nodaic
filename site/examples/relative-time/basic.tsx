import { RelativeTime, Text } from '@nodaic/ui';
import { useState, type ReactElement } from 'react';

const minute = 60_000;

export default function Changed(): ReactElement {
  const [opened] = useState(() => Date.now());
  return (
    <>
      <Text>
        Changed <RelativeTime date={opened - 5 * minute} />
      </Text>
      <Text>
        Made <RelativeTime date={opened - 3 * 24 * 60 * minute} />
      </Text>
      <Text>
        First version <RelativeTime date="2024-05-17T08:30:00Z" />
      </Text>
    </>
  );
}
