import { ImageStrip } from '@nodaic/ui';
import type { ReactElement } from 'react';

const runs = { src: '/nodaic/pictures/runs.svg', width: 640, height: 400 };
const log = { src: '/nodaic/pictures/log.svg', width: 640, height: 400 };

export default function Pictures(): ReactElement {
  return (
    <ImageStrip
      label="Pictures of run 1482"
      images={[
        { ...runs, alt: 'The list of the runs' },
        { ...log, alt: 'The log of the first step' },
        { ...runs, alt: 'The list after the second try' },
        { ...log, alt: 'The log of the second try' },
        { ...runs, alt: 'The list at the end' },
        { ...log, alt: 'The log of the last step' },
      ]}
    />
  );
}
