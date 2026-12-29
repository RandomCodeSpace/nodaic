import { Switch, Text } from '@nodaic/ui';
import { useState, type ReactElement } from 'react';

export default function PublicPage(): ReactElement {
  const [on, setOn] = useState(false);
  return (
    <>
      <Switch checked={on} onCheckedChange={setOn}>
        Show the status page to everyone
      </Switch>
      <Text aria-live="polite">{on ? 'Saved. The page is public.' : 'Saved. The page is private.'}</Text>
    </>
  );
}
