import { Actions, Button, ButtonLink, CopyIcon, IconButton, PlusIcon } from '@nodaic/ui';
import type { ReactElement } from 'react';

export default function Icons(): ReactElement {
  return (
    <Actions>
      <Button>
        <PlusIcon />
        Add a step
      </Button>
      <IconButton label="Copy">
        <CopyIcon />
      </IconButton>
      <ButtonLink href="#open-a-page">Open the page</ButtonLink>
    </Actions>
  );
}
