import { Field, TagsInput } from '@nodaic/ui';
import type { ReactElement } from 'react';

export default function Reviewers(): ReactElement {
  return (
    <Field label="Reviewers" hint="At most three.">
      <TagsInput maxTags={3} defaultValue={['amara', 'jon']} removeLabel={(name) => `Remove ${name}`} />
    </Field>
  );
}
