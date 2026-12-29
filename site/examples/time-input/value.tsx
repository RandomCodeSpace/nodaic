import { TimeInput, type Time } from '@nodaic/dates';
import { Code, Field, Text } from '@nodaic/ui';
import { useState, type ReactElement } from 'react';

export default function Reminder(): ReactElement {
  const [time, setTime] = useState<Time | null>('09:30');
  return (
    <>
      <Field label="Reminder">
        <TimeInput value={time} onValueChange={setTime} />
      </Field>
      <Text>
        Value: <Code>{time ?? 'null'}</Code>
      </Text>
    </>
  );
}
