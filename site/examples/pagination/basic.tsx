import { Pagination } from '@nodaic/ui';
import type { ReactElement } from 'react';

export default function Invoices(): ReactElement {
  return <Pagination label="Pages of invoices" count={12} />;
}
