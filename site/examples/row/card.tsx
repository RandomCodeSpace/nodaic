import { Dot, Row, RowGroup, RowList } from '@nodaic/ui';
import type { ReactElement } from 'react';

export default function Release(): ReactElement {
  return (
    <RowList label="Release">
      <RowGroup card title="Release 2.4" end="2 of 3 done">
        <Row mark={<Dot tone="success" />} end="4 min">
          Build
        </Row>
        <Row mark={<Dot tone="success" />} end="9 min">
          Test
        </Row>
        <Row mark={<Dot tone="info" />} end="Runs">
          Publish
        </Row>
      </RowGroup>
    </RowList>
  );
}
