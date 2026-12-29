import { Calendar, type IsoDate } from '@nodaic/dates';
import { Text } from '@nodaic/ui';
import { useState, type ReactElement } from 'react';

export default function Release(): ReactElement {
  const [day, setDay] = useState<IsoDate>('2027-01-12');
  return (
    <>
      <Calendar aria-label="Day of the release" value={day} onValueChange={setDay} />
      <Text>Release on {day}</Text>
    </>
  );
}
