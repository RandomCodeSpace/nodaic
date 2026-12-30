import { Button, SkipLink, Stack, Text } from '@nodaic/ui';
import { useRef, type ReactElement } from 'react';

export default function Page(): ReactElement {
  const content = useRef<HTMLDivElement>(null);
  return (
    <>
      <SkipLink onClick={() => content.current?.focus()}>Skip to the text of the example</SkipLink>
      <Stack>
        <Stack direction="row" gap="s" wrap>
          <Button>Runs</Button>
          <Button>Reports</Button>
          <Button>Settings</Button>
        </Stack>
        <div ref={content} tabIndex={-1}>
          <Text>Here is the content.</Text>
          <Button>First button of the content</Button>
        </div>
      </Stack>
    </>
  );
}
