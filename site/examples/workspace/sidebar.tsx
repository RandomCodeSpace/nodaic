import {
  Heading,
  NavItem,
  NavList,
  RailButton,
  Spacer,
  Stack,
  Text,
  Workspace,
  type WorkspaceChange,
} from '@nodaic/ui';
import { useState, type ReactElement } from 'react';
import './workspace.css';

export default function Mail(): ReactElement {
  const [open, setOpen] = useState(true);
  const [stored, setStored] = useState(true);

  const change = (next: boolean, { reason }: WorkspaceChange): void => {
    setOpen(next);
    // A narrow window closes the sidebar too, but this is no choice of the user.
    if (reason !== 'window') setStored(next);
  };

  return (
    <Workspace
      className="example-workspace"
      sidebar={{
        label: 'Folders',
        open,
        onOpenChange: change,
        rail: <RailButton />,
        content: (
          <Stack padding="s" gap="s">
            <Stack direction="row" align="center">
              <Text as="span" strong>
                Support
              </Text>
              <Spacer />
              <RailButton />
            </Stack>
            <NavList title="Mail">
              <NavItem href="#inbox" current detail="3">
                Inbox
              </NavItem>
              <NavItem href="#sent">Sent</NavItem>
            </NavList>
          </Stack>
        ),
      }}
    >
      <Stack padding="m" gap="s">
        <Stack direction="row" align="center" gap="s">
          <RailButton />
          <Heading level={3}>Inbox</Heading>
        </Stack>
        <Text>Three new messages wait for an answer.</Text>
        <Text tone="neutral">The user keeps the sidebar {stored ? 'open' : 'closed'}.</Text>
      </Stack>
    </Workspace>
  );
}
