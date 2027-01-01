import { DiffCount, Row, RowList } from '@nodaic/ui';
import type { ReactElement } from 'react';

export default function Files(): ReactElement {
  return (
    <RowList label="Changed files">
      <Row end={<DiffCount added={12} removed={3} />}>cart.ts</Row>
      <Row end={<DiffCount added={210} removed={0} />}>label.ts</Row>
      <Row end={<DiffCount added={0} removed={48} />}>old.ts</Row>
    </RowList>
  );
}
