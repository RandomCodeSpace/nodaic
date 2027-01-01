import { AnswerButtons, Stack, Text } from '@nodaic/ui';
import { useState, type ReactElement } from 'react';

export default function OldFiles(): ReactElement {
  const [answer, setAnswer] = useState('');
  return (
    <Stack gap="s">
      <Text id="files-question">What happens to the old files?</Text>
      <AnswerButtons
        aria-labelledby="files-question"
        onAnswer={setAnswer}
        options={[
          { value: 'keep', label: 'Keep them', detail: 'They need 2 GB.', recommended: true },
          { value: 'move', label: 'Move them to the archive', detail: 'This takes some minutes.' },
          { value: 'remove', label: 'Remove them', warning: 'For ever.', detail: 'There is no copy.' },
        ]}
      />
      <Text tone="neutral">{answer ? `Your answer: ${answer}` : 'No answer yet'}</Text>
    </Stack>
  );
}
