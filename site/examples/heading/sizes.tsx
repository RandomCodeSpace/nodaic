import { Heading, Stack } from '@nodaic/ui';
import type { ReactElement } from 'react';

const sizes = ['2xl', 'xl', 'l', 'm', 's'] as const;

export default function Sizes(): ReactElement {
  return (
    <Stack>
      {sizes.map((size) => (
        <Heading key={size} level={3} size={size}>
          Release notes, size {size}
        </Heading>
      ))}
    </Stack>
  );
}
