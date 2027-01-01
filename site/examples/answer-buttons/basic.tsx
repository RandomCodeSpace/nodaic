import { AnswerButtons, Stack, Text } from '@nodaic/ui';
import { useState, type ReactElement } from 'react';

const tools = [
  { value: 'pnpm', label: 'pnpm', recommended: true },
  { value: 'npm', label: 'npm' },
  { value: 'yarn', label: 'yarn' },
] as const;

export default function Tool(): ReactElement {
  const [busy, setBusy] = useState<(typeof tools)[number]['value']>();
  const [answer, setAnswer] = useState('');
  return (
    <Stack gap="s">
      <Text id="tool-question">Which tool installs the packages?</Text>
      <AnswerButtons
        aria-labelledby="tool-question"
        options={tools}
        busy={busy}
        onAnswer={(tool) => {
          setBusy(tool);
          setTimeout(() => {
            setBusy(undefined);
            setAnswer(tool);
          }, 1000);
        }}
      />
      <Text tone="neutral">{answer ? `Your answer: ${answer}` : 'No answer yet'}</Text>
    </Stack>
  );
}
