import { Field, Select } from '@nodaic/ui';
import type { ReactElement } from 'react';

export default function Branch(): ReactElement {
  return (
    <Field label="Branch">
      <Select
        defaultValue="main"
        options={[
          { value: 'main', label: 'main' },
          { value: 'release', label: 'release/2.4' },
          'line',
          { value: 'login', label: 'feat/login' },
          { value: 'search', label: 'fix/search' },
        ]}
      />
    </Field>
  );
}
