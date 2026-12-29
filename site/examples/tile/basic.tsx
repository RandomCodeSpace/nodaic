import { FileIcon, Stack, Text, Tile } from '@nodaic/ui';
import type { ReactElement } from 'react';

export default function Projects(): ReactElement {
  return (
    <Stack gap="s">
      <Stack direction="row" gap="s">
        <Tile text="W" series={1} />
        <Text as="span">Website</Text>
      </Stack>
      <Stack direction="row" gap="s">
        <Tile icon={<FileIcon />} series={3} />
        <Text as="span">Handbook</Text>
      </Stack>
      <Stack direction="row" gap="s">
        <Tile src="/nodaic/icon.svg" text="N" />
        <Text as="span">Nodaic</Text>
      </Stack>
    </Stack>
  );
}
