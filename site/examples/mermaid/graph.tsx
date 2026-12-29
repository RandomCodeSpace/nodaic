import { Graph } from '@nodaic/graph';
import { readFlowchart } from '@nodaic/graph/mermaid';

const { nodes, edges, direction } = readFlowchart(`flowchart LR
  A[Read files] --> B{Correct?}
  B -->|yes| C[(Store)]
  B -->|no| D[Report]
  C --> E([Release])
  D --> E`);

export default function FromText() {
  return <Graph label="From the files to the release" nodes={nodes} edges={edges} direction={direction} />;
}
