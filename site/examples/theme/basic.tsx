import { Button, Text, Theme } from '@nodaic/ui';
import type { ReactElement } from 'react';
import './theme.css';

export default function Preview(): ReactElement {
  return (
    <Theme look="transit" className="example-theme">
      <Text strong>Preview in Transit</Text>
      <Button variant="primary">Publish</Button>
    </Theme>
  );
}
