import { Row, RowList, Tag } from '@nodaic/ui';
import type { ReactElement } from 'react';

const settings = [
  ['Language', 'The language of all menus and messages.', 'English'],
  ['Notifications', 'A message when a run ends or waits for an answer.', 'On'],
  ['Storage', 'Old logs are deleted after the time that you set here.', '30 days'],
] as const;

export default function Settings(): ReactElement {
  return (
    <RowList label="Settings">
      {settings.map(([name, text, value]) => (
        <Row
          key={name}
          size="large"
          href="#settings"
          detail={text}
          detailPlace="beside"
          end={<Tag>{value}</Tag>}
          arrow
        >
          {name}
        </Row>
      ))}
    </RowList>
  );
}
