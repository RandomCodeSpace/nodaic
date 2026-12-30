import { Grid, QrCode } from '@nodaic/ui';
import type { ReactElement } from 'react';

const letters = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ $%*+-./:';

/** Your application has the parts of a file here. */
const part = (number: number): string =>
  `${String(number)}/4:` +
  Array.from({ length: 1996 }, (_, at) => letters[(at * number * 7 + (at % 13)) % letters.length]).join('');

export default function Photo(): ReactElement {
  return (
    <Grid min="m">
      {[1, 2, 3, 4].map((number) => (
        <QrCode key={number} size="fill" value={part(number)} label={`Part ${String(number)} of 4`} />
      ))}
    </Grid>
  );
}
