import { ProseImage, Stack } from '@nodaic/ui';
import type { ReactElement } from 'react';

export default function Sent(): ReactElement {
  return (
    <Stack direction="row" gap="s" wrap>
      <ProseImage
        size="small"
        src="/nodaic/pictures/runs.svg"
        alt="A list of four runs. One run failed."
        width={960}
        height={540}
      />
      <ProseImage size="small" src="/no-picture.png" alt="Costs of three months" />
    </Stack>
  );
}
