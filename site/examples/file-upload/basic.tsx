import { Field, FileUpload } from '@nodaic/ui';
import type { ReactElement } from 'react';

export default function Invoice(): ReactElement {
  return (
    <Field label="Invoice">
      <FileUpload accept=".pdf">or drop a PDF file here</FileUpload>
    </Field>
  );
}
