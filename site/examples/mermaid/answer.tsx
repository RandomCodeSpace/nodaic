import { MermaidBlock } from '@nodaic/graph/mermaid';

const text = `flowchart TD
  start([Order arrives]) --> stock{In stock?}
  stock -->|yes| pack[Pack the order]
  stock -->|no| buy[Buy more]:::warning
  buy --> pack
  pack --> send([Send it]):::success`;

export default function Answer() {
  return <MermaidBlock text={text} title="What happens to an order" defaultView="live" />;
}
