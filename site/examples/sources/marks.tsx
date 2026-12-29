import { SourceMark, Sources } from '@nodaic/chat';
import { Stack, Text } from '@nodaic/ui';
import { useId, type ReactElement } from 'react';

export default function Marks(): ReactElement {
  const id = useId();
  return (
    <Stack align="stretch">
      <Text>
        A session ends after 30 minutes.
        <SourceMark number={1} href={`#${id}-1`} label="Source 1: Configuration" />
        The change is in version 2.4.0.
        <SourceMark number={2} href={`#${id}-2`} label="Source 2: Release notes" />
      </Text>
      <Sources
        id={id}
        title="Used documents"
        sources={[{ title: 'Configuration' }, { title: 'Release notes' }]}
      />
    </Stack>
  );
}
