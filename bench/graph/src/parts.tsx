// The visible content. All variants render these same components.
import type { GNode } from './scene';
import { pathData, type EdgeStyle } from './paths';

export function NodeCard({ node, selected }: { node: GNode; selected?: boolean | undefined }) {
  return (
    <div className={selected ? 'card selected' : 'card'} data-card={node.id}>
      <span className={`dot ${node.status}`} />
      <span className="text">
        <strong>{node.title}</strong>
        <small>{node.sub}</small>
      </span>
      <span className={`load l${node.load}`}>{node.load}</span>
    </div>
  );
}

export function EdgeBody(p: { style: EdgeStyle; x1: number; y1: number; x2: number; y2: number; label?: string | undefined; selected?: boolean | undefined }) {
  const d = pathData(p.style, p.x1, p.y1, p.x2, p.y2);
  const mx = (p.x1 + p.x2) / 2;
  const my = (p.y1 + p.y2) / 2;
  return (
    <>
      <path className={`line ${p.style}${p.selected ? ' selected' : ''}`} d={d} />
      <path className="hit" d={d} />
      {p.label && (
        <>
          <rect className="label-bg" x={mx - 26} y={my - 9} width={52} height={18} rx={4} />
          <text className="label" x={mx} y={my + 4}>{p.label}</text>
        </>
      )}
    </>
  );
}
