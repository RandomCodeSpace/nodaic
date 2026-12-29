import { Button } from '@nodaic/ui';
import { useState, type ReactElement } from 'react';

export default function Save(): ReactElement {
  const [busy, setBusy] = useState(false);
  function save() {
    setBusy(true);
    setTimeout(() => setBusy(false), 1500);
  }
  return (
    <Button type="button" busy={busy} onClick={save}>
      {busy ? 'Saving…' : 'Save'}
    </Button>
  );
}
