import { Editable, Field } from '@nodaic/ui';
import type { ReactElement } from 'react';

export default function ServiceName(): ReactElement {
  return (
    <Field label="Service name">
      <Editable required defaultValue="api-gateway" />
    </Field>
  );
}
