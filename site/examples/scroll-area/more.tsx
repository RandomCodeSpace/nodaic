import { Row, RowList, ScrollArea } from '@nodaic/ui';
import { useState, type ReactElement } from 'react';

const names = [
  'Account',
  'Appearance',
  'Language',
  'Notices',
  'Privacy',
  'Shortcuts',
  'Storage',
  'Team',
  'Billing',
  'About',
];

export default function Settings(): ReactElement {
  const [page, setPage] = useState('Account');
  return (
    <ScrollArea label="Settings" fade more>
      <RowList label="Pages">
        {names.map((name) => (
          <Row key={name} chosen={name === page} onClick={() => setPage(name)}>
            {name}
          </Row>
        ))}
      </RowList>
    </ScrollArea>
  );
}
