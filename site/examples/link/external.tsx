import { Link, Text } from '@nodaic/ui';
import type { ReactElement } from 'react';

export default function Source(): ReactElement {
  return (
    <Text>
      Read the{' '}
      <Link href="https://github.com/RandomCodeSpace/nodaic" external>
        source code on GitHub
      </Link>
      .
    </Text>
  );
}
