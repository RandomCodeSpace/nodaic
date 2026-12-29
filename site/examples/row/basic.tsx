import { Count, Dot, Row, RowGroup, RowList } from '@nodaic/ui';
import { useState, type ReactElement } from 'react';

const runs = [
  { id: 'a', name: 'Publish the website', time: '14:02', tone: 'info', state: 'Running' },
  { id: 'b', name: 'Check the invoices', time: '13:40', tone: 'attention', state: 'Needs a review' },
  { id: 'c', name: 'Back up the database', time: '02:00', tone: 'success', state: 'Done' },
  { id: 'd', name: 'Send the newsletter', time: 'Mon', tone: 'danger', state: 'Failed' },
] as const;

export default function Runs(): ReactElement {
  const [chosen, setChosen] = useState<string>('b');
  return (
    <RowList label="Runs">
      <RowGroup title="Today" end={<Count count={3} tone="neutral" label="runs" />}>
        {runs.slice(0, 3).map(({ id, name, time, tone, state }) => (
          <Row
            key={id}
            mark={<Dot tone={tone} label={state} />}
            end={time}
            chosen={chosen === id}
            onClick={() => setChosen(id)}
          >
            {name}
          </Row>
        ))}
      </RowGroup>
      <RowGroup title="Last week">
        {runs.slice(3).map(({ id, name, time, tone, state }) => (
          <Row
            key={id}
            mark={<Dot tone={tone} label={state} />}
            end={time}
            chosen={chosen === id}
            onClick={() => setChosen(id)}
          >
            {name}
          </Row>
        ))}
      </RowGroup>
    </RowList>
  );
}
