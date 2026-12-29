import { Editable } from '@nodaic/ui';
import type { ReactElement } from 'react';

export default function Title(): ReactElement {
  return <Editable aria-label="Title of the dashboard" defaultValue="Delivery status" />;
}
