import { CheckboxGroup } from '@nodaic/ui';
import type { ReactElement } from 'react';

const systems = ['linux', 'darwin', 'windows', 'freebsd'];

export default function Platforms(): ReactElement {
  return (
    <CheckboxGroup
      columns
      label="Which systems get this version?"
      defaultValue={['linux/amd64', 'linux/arm64']}
      options={systems.flatMap((system) =>
        ['amd64', 'arm64'].map((chip) => ({ value: `${system}/${chip}`, label: `${system}/${chip}` })),
      )}
    />
  );
}
