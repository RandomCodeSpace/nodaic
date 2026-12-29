import { FileCard } from '@nodaic/chat';
import { Stack } from '@nodaic/ui';
import type { ReactElement } from 'react';

export default function Cards(): ReactElement {
  return (
    <Stack direction="row" wrap>
      <FileCard name="report.pdf" size={1_200_000} href="#show-one-file" />
      <FileCard name="screen.png" size={340_000} progress={0.6} />
      <FileCard name="backup.zip" error="The file is larger than 10 MB." />
    </Stack>
  );
}
