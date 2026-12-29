import { DatePicker, type IsoDate } from '@nodaic/dates';
import { Code, Field, Text } from '@nodaic/ui';
import { useState, type ReactElement } from 'react';

export default function Due(): ReactElement {
  const [day, setDay] = useState<IsoDate | null>('2026-12-29');
  return (
    <>
      <Field label="Due date">
        <DatePicker value={day} onValueChange={setDay} />
      </Field>
      <Text>
        Value: <Code>{day ?? 'null'}</Code>
      </Text>
    </>
  );
}
