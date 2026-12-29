import { Diff, Stack } from '@nodaic/ui';
import type { ReactElement } from 'react';

export default function States(): ReactElement {
  return (
    <Stack>
      <Diff path="src/search.ts" state="loading" />
      <Diff path="public/photo.jpg" status="added" state="binary" />
      <Diff path="docs/start.md" oldPath="docs/intro.md" status="renamed" state="unchanged" />
      <Diff path="src/menu.ts" state="whitespace" />
      <Diff
        path="data/cities.csv"
        state="cut"
        added={48_210}
        hunks={[{ oldStart: 1, newStart: 1, lines: [{ kind: 'added', text: 'Aachen,Germany' }] }]}
      />
      <Diff path="src/start.ts" state="failed" onRetry={() => undefined} />
    </Stack>
  );
}
