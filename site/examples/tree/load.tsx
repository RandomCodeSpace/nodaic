import { Tree, type TreeItem } from '@nodaic/ui';
import type { ReactElement } from 'react';

function loadRuns(): Promise<readonly TreeItem[]> {
  return new Promise((resolve) => {
    setTimeout(
      () =>
        resolve([
          { value: '1482', label: 'Run 1482' },
          { value: '1481', label: 'Run 1481' },
        ]),
      800,
    );
  });
}

export default function History(): ReactElement {
  return <Tree label="History" options={[{ value: 'week', label: 'This week', children: loadRuns }]} />;
}
