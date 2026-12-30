import { Composer } from '@nodaic/chat';
import { Button, RadioGroup, ScrollArea, Text } from '@nodaic/ui';
import { useState, type ReactElement } from 'react';

const days = Array.from({ length: 20 }, (_, at) => {
  const day = `${String(at + 1)} March`;
  return { value: day, label: day };
});

export default function Day(): ReactElement {
  const [day, setDay] = useState('1 March');
  const [answer, setAnswer] = useState('');
  return (
    <Composer
      label="A different day"
      placeholder="Or write a different day"
      inline
      aboveScroll={false}
      above={
        <>
          <Text strong>{answer ? `The release is on ${answer}.` : 'When is the release?'}</Text>
          <ScrollArea label="Days" fade>
            <RadioGroup aria-label="Days" options={days} value={day} onValueChange={setDay} />
          </ScrollArea>
        </>
      }
      canSend
      onSend={(text) => setAnswer(text || day)}
      bar={
        <Button type="submit" variant="primary">
          Answer
        </Button>
      }
    />
  );
}
