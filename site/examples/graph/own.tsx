import { Graph, type GraphNode } from '@nodaic/graph';
import { Avatar, Meter } from '@nodaic/ui';
import type { ReactElement } from 'react';
import './own.css';

interface Team extends GraphNode {
  lead: string;
  load: number;
}

const size = { width: 200, height: 92 };
const teams: readonly Team[] = [
  { id: 'design', label: 'Design', lead: 'Ada King', load: 60, size, position: { x: 0, y: 0 } },
  { id: 'web', label: 'Web', lead: 'Lin Park', load: 90, size, position: { x: 250, y: 60 } },
  { id: 'ops', label: 'Operations', lead: 'Sam Ortiz', load: 35, size, position: { x: 500, y: 0 } },
];

const edges = [
  { from: 'design', to: 'web' },
  { from: 'web', to: 'ops' },
];

function show({ label, lead, load }: Team): ReactElement {
  return (
    <div className="team">
      <Avatar name={lead} />
      <div>
        <strong>{label}</strong>
        <span>{lead}</span>
      </div>
      <Meter label={`Load of ${label}`} value={load} max={100} valueText={`${String(load)}%`} />
    </div>
  );
}

export default function Own(): ReactElement {
  return <Graph label="Teams" nodes={teams} edges={edges} renderNode={show} />;
}
