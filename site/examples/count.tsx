import { Button } from '@nodaic/ui';
import { useState, type ReactElement } from 'react';

export default function Count(): ReactElement {
  const [count, setCount] = useState(0);
  return (
    <Button type="button" variant="primary" onClick={() => setCount(count + 1)}>
      Add one ({count})
    </Button>
  );
}
