import { Link, Text, VisuallyHidden } from '@nodaic/ui';
import type { ReactElement } from 'react';

export default function Invoice(): ReactElement {
  return (
    <Text>
      Invoice INV-2041 is paid.{' '}
      <Link href="#say-more-than-the-screen">
        Download<VisuallyHidden> invoice INV-2041</VisuallyHidden>
      </Link>
    </Text>
  );
}
