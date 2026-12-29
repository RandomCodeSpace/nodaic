import { Button, Dialog, Stack } from '@nodaic/ui';
import type { ReactElement } from 'react';

export default function Picture(): ReactElement {
  return (
    <Stack align="start">
      <Dialog trigger={<Button>Open the plan</Button>} size="full" aria-label="Plan of the building">
        <svg viewBox="0 0 120 70" width="100%" height="100%" role="img" aria-label="Two rooms and a hall">
          <path d="M10 10h100v50H10zM10 35h55M65 10v50" fill="none" stroke="currentColor" strokeWidth="0.4" />
        </svg>
      </Dialog>
    </Stack>
  );
}
