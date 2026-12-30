import { Composer } from '@nodaic/chat';
import { Button, Spacer, Stack, Text } from '@nodaic/ui';
import { useState, type ReactElement } from 'react';

export default function Command(): ReactElement {
  const [draft, setDraft] = useState('/test');
  const [sent, setSent] = useState('nothing');
  const command = /^\/\w+/.exec(draft)?.[0];
  return (
    <Stack>
      <Text>Sent: {sent}</Text>
      <Composer
        label="Message to the assistant"
        value={draft}
        onValueChange={setDraft}
        onSend={(text) => {
          setSent(text);
          setDraft('');
        }}
        bar={
          <Stack direction="row" gap="xs">
            <Button variant="quiet" onClick={() => setDraft('')}>
              Clear
            </Button>
            <Spacer />
            <Button type="submit" variant="primary">
              {command ? `Run ${command}` : 'Send'}
            </Button>
          </Stack>
        }
      />
    </Stack>
  );
}
