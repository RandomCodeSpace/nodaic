import { NavItem, NavList } from '@nodaic/ui';
import type { ReactElement } from 'react';

export default function Settings(): ReactElement {
  return (
    <NavList title="Settings">
      <NavItem href="#properties" current>
        General
      </NavItem>
      <NavItem href="#properties">Members</NavItem>
      <NavItem href="#properties">Billing</NavItem>
    </NavList>
  );
}
