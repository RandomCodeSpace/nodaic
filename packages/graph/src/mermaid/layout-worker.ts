// Runs only in a worker. It gives each node of a large flowchart its place.
import { layoutGraph } from '../layout.ts';
import type { LayoutJob } from './arrange.ts';

addEventListener('message', ({ data }: MessageEvent<LayoutJob>) => {
  const { nodes, edges, groups, direction } = data;
  postMessage(layoutGraph(nodes, edges, { groups, direction }));
});
// The page can send its work now.
postMessage(null);
