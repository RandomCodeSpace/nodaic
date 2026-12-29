import { Button, CopyIcon, IconButton, Stack, Tooltip, TooltipProvider } from '@nodaic/ui';
import type { ReactElement } from 'react';

export default function GraphTools(): ReactElement {
  return (
    <TooltipProvider>
      <Stack direction="row" wrap>
        <Tooltip text="Show the full graph">
          <Button>Fit</Button>
        </Tooltip>
        <Tooltip text="Copy the address">
          <IconButton label="Copy the address">
            <CopyIcon />
          </IconButton>
        </Tooltip>
      </Stack>
    </TooltipProvider>
  );
}
