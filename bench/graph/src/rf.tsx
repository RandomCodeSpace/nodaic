// Variant "rf": React Flow as its documentation recommends.
import { useCallback, useMemo } from 'react';
import { MiniMap, ReactFlow, ReactFlowProvider, addEdge, useEdgesState, useNodesState, useReactFlow, type Connection } from '@xyflow/react';
import '@xyflow/react/dist/base.css';
import './rf.css';
import type { Scene, View } from './scene';
import type { EdgeStyle } from './paths';
import { Tools, common, edgeTypes, toRfEdge, toRfNode, type RfEdge, type RfNode } from './rf-parts';

export type RfProps = { scene: Scene; view: View; style: EdgeStyle; onlyVisible: boolean; minimap: boolean; controlled: boolean };
const mapStyle = { width: 200, height: 130 };

function Uncontrolled(p: RfProps) {
  const nodes = useMemo(() => p.scene.nodes.map((n) => toRfNode(n)), [p.scene]);
  const edges = useMemo(() => p.scene.edges.map((e) => toRfEdge(e, p.style)), [p.scene, p.style]);
  const flow = useReactFlow<RfNode, RfEdge>();
  const connect = useCallback((c: Connection) => flow.addEdges({ ...c, id: `c${c.source}${c.target}`, type: 'line', data: { style: p.style } }), [flow, p.style]);
  return (
    <ReactFlow {...common} defaultNodes={nodes} defaultEdges={edges} onConnect={connect} onlyRenderVisibleElements={p.onlyVisible} defaultViewport={{ x: p.view.x, y: p.view.y, zoom: p.view.k }} aria-label="Graph">
      <Tools />
      {p.minimap && <MiniMap className="map" style={mapStyle} pannable nodeBorderRadius={0} />}
    </ReactFlow>
  );
}

function Controlled(p: RfProps) {
  const [nodes, , onNodesChange] = useNodesState(useMemo(() => p.scene.nodes.map((n) => toRfNode(n)), [p.scene]));
  const [edges, setEdges, onEdgesChange] = useEdgesState(useMemo(() => p.scene.edges.map((e) => toRfEdge(e, p.style)), [p.scene, p.style]));
  const connect = useCallback((c: Connection) => setEdges((list) => addEdge({ ...c, type: 'line', data: { style: p.style } } as RfEdge, list)), [setEdges, p.style]);
  return (
    <ReactFlow {...common} edgeTypes={edgeTypes} nodes={nodes} edges={edges} onNodesChange={onNodesChange} onEdgesChange={onEdgesChange} onConnect={connect} onlyRenderVisibleElements={p.onlyVisible} defaultViewport={{ x: p.view.x, y: p.view.y, zoom: p.view.k }} aria-label="Graph">
      <Tools />
      {p.minimap && <MiniMap className="map" style={mapStyle} pannable nodeBorderRadius={0} />}
    </ReactFlow>
  );
}

export function RfGraph(p: RfProps) {
  return <ReactFlowProvider>{p.controlled ? <Controlled {...p} /> : <Uncontrolled {...p} />}</ReactFlowProvider>;
}

// React Flow as its page about server HTML recommends: no provider, sizes and ports given.
export function RfServerGraph({ scene, view, style }: Pick<RfProps, 'scene' | 'view' | 'style'>) {
  const nodes = useMemo(() => scene.nodes.map((n) => toRfNode(n)), [scene]);
  const edges = useMemo(() => scene.edges.map((e) => toRfEdge(e, style)), [scene, style]);
  return <ReactFlow {...common} nodes={nodes} edges={edges} width={1280} height={720} defaultViewport={{ x: view.x, y: view.y, zoom: view.k }} aria-label="Graph" />;
}
