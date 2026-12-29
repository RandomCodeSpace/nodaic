import { Dot, NavItem, NavList } from '@nodaic/ui';
import type { ReactElement } from 'react';

export default function Projects(): ReactElement {
  return (
    <NavList title="Projects">
      <NavItem href="#properties" mark={<Dot tone="success" label="Passed" />} detail="4 min">
        billing-service
      </NavItem>
      <NavItem href="#properties" mark={<Dot tone="danger" label="Failed" />} detail="1 h">
        mobile-app
      </NavItem>
    </NavList>
  );
}
