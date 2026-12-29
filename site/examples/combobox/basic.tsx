import { Combobox, Field } from '@nodaic/ui';
import type { ReactElement } from 'react';

export default function Branch(): ReactElement {
  return (
    <Field label="Branch">
      <Combobox
        name="branch"
        options={[
          { value: 'main', label: 'main', detail: 'Updated today' },
          { value: 'next', label: 'next', detail: 'Updated 3 days ago' },
          { value: 'fix-login', label: 'fix-login', detail: 'Updated last week' },
        ]}
        empty="No branch has this name."
      />
    </Field>
  );
}
