import { Button, ButtonGroup, CopyIcon, IconButton } from '@nodaic/ui';
import { useState, type ReactElement } from 'react';

export default function CopyLink(): ReactElement {
  const [message, setMessage] = useState('Not copied');
  return (
    <>
      <ButtonGroup label="Share the report">
        <Button onClick={() => setMessage('Report sent')}>Send report</Button>
        <IconButton variant="secondary" label="Copy the link" onClick={() => setMessage('Link copied')}>
          <CopyIcon />
        </IconButton>
      </ButtonGroup>
      <p aria-live="polite">{message}</p>
    </>
  );
}
