import { Button, NavItem, NavList, RailButton, Stack, Text, Workspace } from '@nodaic/ui';
import { useState, type ReactElement } from 'react';
import './workspace.css';

export default function Room(): ReactElement {
  const [open, setOpen] = useState(false);
  return (
    <Workspace
      className="example-workspace"
      sidebar={{
        label: 'Folders',
        rail: <RailButton />,
        content: (
          <Stack padding="s" gap="s">
            <RailButton />
            <NavList title="Mail">
              <NavItem href="#inbox" current>
                Inbox
              </NavItem>
              <NavItem href="#sent">Sent</NavItem>
            </NavList>
          </Stack>
        ),
      }}
      panel={{
        id: 'example-message',
        label: 'Message',
        open,
        onOpenChange: setOpen,
        content: (
          <Stack padding="m">
            <Text>In a window below 1400 px, the folders are a rail now.</Text>
          </Stack>
        ),
      }}
    >
      <Stack padding="m" gap="s" align="start">
        <Text>Three new messages wait for an answer.</Text>
        <Button onClick={() => setOpen(true)}>Open the message</Button>
      </Stack>
    </Workspace>
  );
}
