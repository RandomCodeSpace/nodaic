import { Text, VisuallyHidden } from '@nodaic/ui';
import type { ReactElement } from 'react';

export default function Change(): ReactElement {
  return (
    <Text numeric>
      <span aria-hidden="true">+12 / −3</span>
      <VisuallyHidden>12 lines added and 3 lines removed</VisuallyHidden>
    </Text>
  );
}
