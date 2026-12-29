import { Field, FileUpload } from '@nodaic/ui';
import type { ReactElement } from 'react';

export default function Pictures(): ReactElement {
  return (
    <Field label="Screenshots">
      <FileUpload multiple accept="image/*" maxSize={2_000_000} maxFiles={4}>
        or drop up to 4 pictures of at most 2 MB each
      </FileUpload>
    </Field>
  );
}
