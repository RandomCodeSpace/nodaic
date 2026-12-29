import { Field, NumberInput, Text } from '@nodaic/ui';
import { useState, type ReactElement } from 'react';

export default function Seats(): ReactElement {
  const [seats, setSeats] = useState<number | null>(5);
  return (
    <>
      <Field label="More seats">
        <NumberInput value={seats} onValueChange={setSeats} min={0} max={100} />
      </Field>
      <Text>{seats === null ? 'Type a number.' : `${seats * 12} EUR more per month`}</Text>
    </>
  );
}
