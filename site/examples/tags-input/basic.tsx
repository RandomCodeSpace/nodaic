import { Field, TagsInput } from '@nodaic/ui';
import type { ReactElement } from 'react';

export default function Topics(): ReactElement {
  return (
    <Field label="Topics" hint="Press Enter or type a comma after each word.">
      <TagsInput defaultValue={['payments', 'typescript']} />
    </Field>
  );
}
