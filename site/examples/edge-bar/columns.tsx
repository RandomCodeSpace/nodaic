import { Card, EdgeBar, Row, RowList, ScrollArea, Spacer, Stack, Text } from '@nodaic/ui';
import { useRef, type ReactElement } from 'react';
import './edge-bar.css';

const runs = Array.from({ length: 12 }, (_, index) => `Run ${String(1482 - index)}`);
const lines = Array.from(
  { length: 16 },
  (_, index) => `Step ${String(index + 1)} passed in ${String(index + 2)}\u00A0s.`,
);

export default function Runs(): ReactElement {
  const list = useRef<HTMLElement>(null);
  const log = useRef<HTMLElement>(null);
  return (
    <Card>
      <EdgeBar side="top" of={[list, log]}>
        <Text as="span" strong>
          Runs
        </Text>
        <Spacer />
        <Text as="span" tone="neutral">
          {runs.length}
        </Text>
      </EdgeBar>
      <div className="example-edge-columns">
        <ScrollArea ref={list} fade label="Runs" className="example-edge-column">
          <RowList label="Runs">
            {runs.map((run, index) => (
              <Row key={run} chosen={index === 0} onClick={() => undefined}>
                {run}
              </Row>
            ))}
          </RowList>
        </ScrollArea>
        <ScrollArea ref={log} fade label="Log" className="example-edge-column">
          <Stack padding="s" gap="s">
            {lines.map((line) => (
              <Text key={line}>{line}</Text>
            ))}
          </Stack>
        </ScrollArea>
      </div>
    </Card>
  );
}
