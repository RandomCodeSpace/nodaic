import { Prose, ProseImage } from '@nodaic/ui';
import type { ReactElement } from 'react';

export default function Report(): ReactElement {
  return (
    <Prose compact>
      <p>One run failed:</p>
      <ProseImage
        src="/nodaic/pictures/runs.svg"
        alt="A list of four runs. One run failed."
        width={960}
        height={540}
      />
      <p>This picture is not there:</p>
      <ProseImage src="/no-picture.png" alt="Costs of three months" />
    </Prose>
  );
}
