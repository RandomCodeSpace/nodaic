import { NavItem, NavList, RailButton, Shell, Spacer, Stack, Text } from '@nodaic/ui';
import type { ReactElement } from 'react';
import './shell.css';

export default function OwnBar(): ReactElement {
  return (
    <Shell
      className="example-shell"
      railLabel="Mail folders"
      rail={
        <NavList title="Mail">
          <NavItem href="#inbox" current detail="3">
            Inbox
          </NavItem>
          <NavItem href="#sent">Sent</NavItem>
        </NavList>
      }
      bar={
        <Stack direction="row" className="example-shell-bar">
          <RailButton label="Open the folders" />
          <Text as="span" strong>
            Support
          </Text>
          <Spacer />
          <Text as="span" tone="neutral">
            Amara Diallo
          </Text>
        </Stack>
      }
    >
      <div className="example-shell-content">
        <Text>Three new messages wait for an answer.</Text>
      </div>
    </Shell>
  );
}
