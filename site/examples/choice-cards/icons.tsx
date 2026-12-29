import { ChoiceCards, FileIcon, UploadIcon } from '@nodaic/ui';
import type { ReactElement } from 'react';

export default function Source(): ReactElement {
  return (
    <ChoiceCards
      label="Start a project"
      defaultValue="empty"
      options={[
        { value: 'empty', label: 'Empty project', detail: 'You add the files.', icon: <FileIcon /> },
        { value: 'import', label: 'Import', detail: 'Copy an archive.', icon: <UploadIcon /> },
      ]}
    />
  );
}
