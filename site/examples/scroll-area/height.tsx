import { ScrollArea, Text } from '@nodaic/ui';
import type { ReactElement } from 'react';
import './height.css';

export default function Terms(): ReactElement {
  return (
    <ScrollArea label="Terms of the trial" className="example-terms">
      <Text>The trial is free for 14 days. You can stop it at any time.</Text>
      <Text>After the trial, the plan costs 29 EUR for each month.</Text>
      <Text>We keep your data for 30 days after you stop.</Text>
      <Text>You can export all data before that date.</Text>
      <Text>We send a message 3 days before the trial ends.</Text>
    </ScrollArea>
  );
}
