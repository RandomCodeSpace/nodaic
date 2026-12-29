import { Bar, Button, Heading, NavItem, NavList, Shell, Spacer, Text } from '@nodaic/ui';
import type { ReactElement } from 'react';
import './shell.css';

export default function App(): ReactElement {
  return (
    <Shell
      className="example-shell"
      bar={
        <Bar brand={<span>Harbor</span>}>
          <Spacer />
          <Button size="small">New run</Button>
        </Bar>
      }
      rail={
        <NavList title="Project">
          <NavItem href="#runs" current>
            Runs
          </NavItem>
          <NavItem href="#files">Files</NavItem>
          <NavItem href="#settings">Settings</NavItem>
        </NavList>
      }
      railLabel="Project navigation"
    >
      <div className="example-shell-content">
        <Heading level={3}>Runs</Heading>
        <Text>14 runs this week. One run failed.</Text>
      </div>
    </Shell>
  );
}
