import { NavTabs } from '@nodaic/ui';
import type { ReactElement } from 'react';

export default function MainPages(): ReactElement {
  return (
    <NavTabs aria-label="Main pages">
      <a href="#properties" aria-current="page">
        Projects
      </a>
      <a href="#properties">Runs</a>
      <a href="#properties">People</a>
    </NavTabs>
  );
}
