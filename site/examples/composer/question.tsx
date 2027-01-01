import { Composer, type ComposerLive } from '@nodaic/chat';
import { Button, RadioGroup, Text } from '@nodaic/ui';
import { useState, type ReactElement } from 'react';

const versions = [
  { value: 'small', label: '2.4.1, with only the repair' },
  { value: 'large', label: '2.5.0, with the new table' },
];
const live: ComposerLive = {
  state: 'Question',
  text: 'Which version do you want to release?',
  time: '2m',
  tone: 'attention',
};

export default function Question(): ReactElement {
  const [version, setVersion] = useState('small');
  const [answer, setAnswer] = useState<string>();
  if (answer !== undefined)
    return (
      <Composer
        label="Message to the assistant"
        placeholder="Write a message"
        above={<Text tone="neutral">Your answer: {answer}</Text>}
        onSend={() => setAnswer(undefined)}
      />
    );
  return (
    <Composer
      label="A different answer"
      placeholder="Or write your own answer"
      live={live}
      canSend
      ask={{
        id: 'version',
        folds: true,
        question: (
          <RadioGroup aria-label="Version" options={versions} value={version} onValueChange={setVersion} />
        ),
        no: <Button onClick={() => setAnswer('none')}>Decline</Button>,
        yes: (
          <Button type="submit" variant="primary">
            Answer
          </Button>
        ),
      }}
      onSend={(text) => setAnswer(text || version)}
    />
  );
}
