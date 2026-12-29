import { Pagination } from '@nodaic/ui';
import type { ReactElement } from 'react';

export default function Runs(): ReactElement {
  return <Pagination label="Pages of runs" count={5} value={2} href={(page) => `#page-${String(page)}`} />;
}
