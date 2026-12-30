import { CodeView, Stack } from '@nodaic/ui';
import type { ReactElement } from 'react';

export default function States(): ReactElement {
  return (
    <Stack>
      <CodeView label="src/search.ts" state="loading" />
      <CodeView label="empty.txt" code="" />
      <CodeView label="photo.jpg" state="binary" />
      <CodeView label="cities.csv" state="cut" code={['Aachen,Germany', 'Aarhus,Denmark', 'Abu Dhabi,UAE']} />
      <CodeView label="src/start.ts" state="failed" onRetry={() => undefined} />
    </Stack>
  );
}
