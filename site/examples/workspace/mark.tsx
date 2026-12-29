import {
  ContextMenu,
  Count,
  MenuItem,
  NavItem,
  NavList,
  RailButton,
  Stack,
  Text,
  Workspace,
} from '@nodaic/ui';
import type { ReactElement } from 'react';
import './workspace.css';

function Mark(): ReactElement {
  return (
    <ContextMenu
      trigger={
        <Count count={3} label={false}>
          <RailButton size="large" label="Harbor, 3 new messages">
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M12 2l9 5v10l-9 5-9-5V7z" fill="currentColor" />
            </svg>
          </RailButton>
        </Count>
      }
    >
      <MenuItem>Settings</MenuItem>
      <MenuItem>Sign out</MenuItem>
    </ContextMenu>
  );
}

export default function Harbor(): ReactElement {
  return (
    <Workspace
      className="example-workspace"
      sidebar={{
        label: 'Folders',
        rail: <Mark />,
        content: (
          <Stack padding="s" gap="s">
            <Stack direction="row">
              <Mark />
            </Stack>
            <NavList title="Mail">
              <NavItem href="#inbox" current detail="3">
                Inbox
              </NavItem>
            </NavList>
          </Stack>
        ),
      }}
    >
      <Stack padding="m">
        <Text>Press the mark to close the sidebar. Press it with the right button for its menu.</Text>
      </Stack>
    </Workspace>
  );
}
