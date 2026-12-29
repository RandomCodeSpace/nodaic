import { Composer } from '@nodaic/chat';
import { RadioGroup, Text } from '@nodaic/ui';
import { useState, type ReactElement } from 'react';

const versions = [
  { value: 'small', label: '2.4.1, with only the repair' },
  { value: 'large', label: '2.5.0, with the new table' },
];

export default function Question(): ReactElement {
  const [version, setVersion] = useState('small');
  const [answer, setAnswer] = useState<string>();
  return (
    <Composer
      label="Message to the assistant"
      placeholder="Write a message"
      {...(answer === undefined
        ? {
            hide: 'text',
            canSend: true,
            sendLabel: 'Answer',
            above: (
              <RadioGroup
                label="Which version do you want to release?"
                options={versions}
                value={version}
                onValueChange={setVersion}
              />
            ),
          }
        : { above: <Text tone="neutral">Your answer: {answer}</Text> })}
      onSend={(text) => setAnswer(text || version)}
    />
  );
}
