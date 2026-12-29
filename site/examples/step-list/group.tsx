import { Step, StepList } from '@nodaic/chat';
import { FileIcon } from '@nodaic/ui';
import type { ReactElement } from 'react';

const files = ['invoice.ts', 'report.ts', 'total.ts'];

export default function Files(): ReactElement {
  return (
    <StepList label="Files">
      <Step
        icon={<FileIcon />}
        title="Read 3 files"
        time="2.1s"
        steps={() => files.map((file) => <Step key={file} icon={<FileIcon />} title="Read" file={file} />)}
      />
    </StepList>
  );
}
