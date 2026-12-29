import { Button, Stack, Tag, Tour } from '@nodaic/ui';
import { useRef, type ReactElement } from 'react';

export default function Release(): ReactElement {
  const state = useRef<HTMLSpanElement>(null);
  const run = useRef<HTMLButtonElement>(null);
  const publish = useRef<HTMLButtonElement>(null);
  return (
    <Stack direction="row" wrap>
      <Tag ref={state} tone="success">
        Passed
      </Tag>
      <Button ref={run}>Run again</Button>
      <Button ref={publish} variant="primary">
        Publish
      </Button>
      <Tour
        label="Explain this page"
        steps={[
          { target: () => state.current, title: 'State', description: 'The tag shows the last run.' },
          { target: () => run.current, title: 'Run again', description: 'This button repeats the run.' },
          { target: () => publish.current, title: 'Publish', description: 'This button releases it.' },
        ]}
      />
    </Stack>
  );
}
