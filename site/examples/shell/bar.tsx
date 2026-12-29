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
        <Stack direction="row" padding="m">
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
      <Stack padding="l" gap="s">
        <Text>Three new messages wait for an answer.</Text>
      </Stack>
    </Shell>
  );
}
