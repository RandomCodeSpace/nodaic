import { Calendar, DatesTranslation } from '@nodaic/dates';
import type { ReactElement } from 'react';

export default function German(): ReactElement {
  return (
    <DatesTranslation
      words={{
        previousMonth: 'Voriger Monat',
        nextMonth: 'Nächster Monat',
        today: 'Heute',
        selected: 'gewählt',
      }}
    >
      <Calendar lang="de" locale="de-DE" aria-label="Liefertag" defaultValue="2027-01-12" />
    </DatesTranslation>
  );
}
