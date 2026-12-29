import { Field, FileUpload } from '@nodaic/ui';
import { useState, type ReactElement } from 'react';

export default function Upload(): ReactElement {
  const [files, setFiles] = useState<readonly File[]>(() => [
    new File(['x'.repeat(84_000)], 'invoice-2041.pdf', { type: 'application/pdf', lastModified: 0 }),
  ]);
  return (
    <Field label="Attachments" hint="This example does not send the files.">
      <FileUpload
        multiple
        value={files}
        onValueChange={setFiles}
        fileState={() => ({ progress: 45, note: 'Sending' })}
      />
    </Field>
  );
}
