// A picture of the graph for server HTML: attributes only, no style, no script.
// Any engine can start from it.
import type { Scene } from './scene';
import type { EdgeStyle } from './paths';
import { EdgeBody, NodeCard } from './parts';

export function StaticGraph({ scene, style }: { scene: Scene; style: EdgeStyle }) {
  const { x, y, w, h } = scene.bounds;
  return (
    <svg className="static" viewBox={`${x - 20} ${y - 20} ${w + 40} ${h + 40}`} role="group" aria-label="Graph">
      {scene.edges.map((e) => {
        const a = scene.nodes[e.s]!;
        const b = scene.nodes[e.t]!;
        return <EdgeBody key={e.id} style={style} x1={a.x + a.w} y1={a.y + a.h / 2} x2={b.x} y2={b.y + b.h / 2} label={e.label} />;
      })}
      {scene.nodes.map((n) => (
        <foreignObject key={n.id} x={n.x} y={n.y} width={n.w} height={n.h}><NodeCard node={n} /></foreignObject>
      ))}
    </svg>
  );
}
