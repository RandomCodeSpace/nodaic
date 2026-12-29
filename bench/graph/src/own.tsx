// Variant "own": the React part of the own engine.
import { memo, useLayoutEffect, useReducer, useRef, useState } from 'react';
import { Engine, type Options } from './engine';
import { EdgeBody, NodeCard } from './parts';
import { pathData } from './paths';
import type { Scene, View } from './scene';
import './own.css';

function useKey(engine: Engine, key: string) {
  const [, update] = useReducer((n: number) => n + 1, 0);
  useLayoutEffect(() => engine.on(key, update), [engine, key]);
}

const NodeBox = memo(function NodeBox({ engine, i }: { engine: Engine; i: number }) {
  useKey(engine, `n${i}`);
  const ref = useRef<HTMLDivElement>(null);
  const x = engine.geo.x[i]!;
  const y = engine.geo.y[i]!;
  // CSSOM, so that server HTML has no style attribute.
  useLayoutEffect(() => { ref.current!.style.transform = `translate(${x}px,${y}px)`; }, [x, y]);
  const node = engine.scene.nodes[i]!;
  const selected = engine.selNodes.has(i);
  return (
    <div ref={ref} className="ng-node" data-node={i} tabIndex={0} role="group" aria-roledescription="node" aria-label={`${node.title}, ${node.sub}`} aria-describedby="ng-help">
      <span className="port in" />
      <NodeCard node={node} selected={selected} />
      <span className="port out" data-port={i} />
    </div>
  );
});

const EdgeLine = memo(function EdgeLine({ engine, i }: { engine: Engine; i: number }) {
  useKey(engine, `e${i}`);
  const e = engine.scene.edges[i]!;
  const a = engine.scene.nodes[e.s]!;
  const { x, y } = engine.geo;
  return (
    <g data-edge={i} role="img" aria-label={`${a.title} to ${engine.scene.nodes[e.t]!.title}`}>
      <EdgeBody style={engine.o.style} x1={x[e.s]! + a.w} y1={y[e.s]! + a.h / 2} x2={x[e.t]!} y2={y[e.t]! + a.h / 2} label={e.label} selected={engine.selEdges.has(i)} />
    </g>
  );
});

function Window({ engine }: { engine: Engine }) {
  useKey(engine, 'window');
  const { nodes, edges } = engine.window;
  return (
    <>
      {engine.o.edges === 'svg' && (
        <svg className="ng-edges" width="1" height="1">{edges.map((i) => <EdgeLine key={i} engine={engine} i={i} />)}</svg>
      )}
      {nodes.map((i) => <NodeBox key={i} engine={engine} i={i} />)}
    </>
  );
}

function Extras({ engine }: { engine: Engine }) {
  useKey(engine, 'state');
  const p = engine.pending;
  return p && (
    <svg className="ng-edges" width="1" height="1">
      <path className={`line ${engine.o.style}`} d={pathData(engine.o.style, engine.geo.x[p.from]! + engine.scene.nodes[p.from]!.w, engine.geo.y[p.from]! + 32, p.to.x, p.to.y)} />
    </svg>
  );
}
function Live({ engine }: { engine: Engine }) {
  useKey(engine, 'state');
  return <div className="sr" aria-live="assertive">{engine.message}</div>;
}

export function OwnGraph({ scene, view, options, minimap = true }: { scene: Scene; view: View; options: Options; minimap?: boolean }) {
  const [engine] = useState(() => new Engine(scene, view, options));
  const root = useRef<HTMLDivElement>(null);
  const world = useRef<HTMLDivElement>(null);
  const overlay = useRef<HTMLCanvasElement>(null);
  const map = useRef<HTMLCanvasElement>(null);
  useLayoutEffect(() => engine.mount(root.current!, world.current!, overlay.current!, map.current), [engine]);
  return (
    <div ref={root} className="ng-root" role="application" aria-label="Graph">
      <canvas ref={overlay} className="ng-overlay" aria-hidden="true" />
      <div ref={world} className="ng-world">
        <Window engine={engine} />
        <Extras engine={engine} />
      </div>
      <div className="tools">
        <button aria-label="Zoom in" onClick={() => engine.zoomCenter(1.2)}>+</button>
        <button aria-label="Zoom out" onClick={() => engine.zoomCenter(1 / 1.2)}>-</button>
        <button aria-label="Fit" onClick={() => engine.fit()}>[]</button>
      </div>
      {minimap && <canvas ref={map} className="map" role="img" aria-label="Minimap" />}
      <div id="ng-help" className="sr">Press Enter to select a node. Then use the arrow keys to move it.</div>
      <Live engine={engine} />
    </div>
  );
}
