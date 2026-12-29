import { Link, Text } from '@nodaic/ui';
import { useState, type ReactElement } from 'react';

export default function Draft(): ReactElement {
  const [kept, setKept] = useState(true);
  return (
    <Text>
      {kept ? 'The draft is kept for 30 days.' : 'The draft is gone.'}{' '}
      <Link onClick={() => setKept(!kept)}>{kept ? 'Remove the draft now' : 'Bring it back'}</Link>
    </Text>
  );
}
