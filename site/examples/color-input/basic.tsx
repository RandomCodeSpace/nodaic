import { ColorInput, Field } from '@nodaic/ui';
import type { ReactElement } from 'react';

export default function LabelColor(): ReactElement {
  return (
    <Field label="Color of the label">
      <ColorInput defaultValue="#1b51a5" />
    </Field>
  );
}
