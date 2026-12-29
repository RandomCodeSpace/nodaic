import { Field, TextInput } from '@nodaic/ui';
import type { ReactElement } from 'react';

export default function ProjectName(): ReactElement {
  return (
    <Field label="Project name" hint="Use letters, numbers and hyphens.">
      <TextInput defaultValue="billing-service" />
    </Field>
  );
}
