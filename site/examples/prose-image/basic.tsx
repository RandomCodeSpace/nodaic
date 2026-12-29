import { Prose, ProseImage } from '@nodaic/ui';
import type { ReactElement } from 'react';

const chart =
  'data:image/svg+xml,' +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 120"><path fill="#e8edf5" d="M0 0h320v120H0z"/><path fill="none" stroke="#1b51a5" stroke-width="3" d="M10 100 90 60l80 20 140-60"/></svg>',
  );

export default function Report(): ReactElement {
  return (
    <Prose compact>
      <p>The sales go up:</p>
      <ProseImage src={chart} alt="Sales of three months" width={320} height={120} />
      <p>This picture is not there:</p>
      <ProseImage src="/no-picture.png" alt="Costs of three months" />
    </Prose>
  );
}
