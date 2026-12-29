import { Step, StepList } from '@nodaic/chat';
import { IconButton, Link, Menu, MenuItem, MoreIcon } from '@nodaic/ui';
import type { ReactElement } from 'react';

export default function Change(): ReactElement {
  return (
    <StepList label="Change">
      <Step
        title="Changed"
        control={<Link href="#total">total.ts</Link>}
        result="+12 −3"
        time="0.3s"
        detail={<p>The sum now leaves out the credit notes.</p>}
        actions={
          <Menu
            trigger={
              <IconButton label="Actions for the change" size="tiny">
                <MoreIcon />
              </IconButton>
            }
          >
            <MenuItem>Copy the change</MenuItem>
            <MenuItem>Undo the change</MenuItem>
          </Menu>
        }
      />
    </StepList>
  );
}
