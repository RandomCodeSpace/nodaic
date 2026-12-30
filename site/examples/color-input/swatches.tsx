import { ColorInput, Field } from '@nodaic/ui';
import type { ReactElement } from 'react';

export default function Swatches(): ReactElement {
  return (
    <Field label="Color of the project">
      <ColorInput
        defaultValue="#2f7d4f"
        options={[
          { value: '#1b51a5', label: 'Blue' },
          { value: '#2f7d4f', label: 'Green' },
          { value: '#a5421b', label: 'Orange' },
          { value: '#8a6a00', label: 'Yellow' },
        ]}
      />
    </Field>
  );
}
