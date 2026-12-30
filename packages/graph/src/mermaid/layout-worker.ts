// Runs only in a worker. It gives each node of a large flowchart its place.
import { layoutGraph } from '../layout.ts';
import type { LayoutJob } from './arrange.ts';

addEventListener('message', (event: MessageEvent<LayoutJob>) => {
  // Only the page that made this worker can send something, and the browser gives such a message no origin.
  if (event.origin !== '' && event.origin !== location.origin) return;
  const { nodes, edges, groups, direction } = event.data;
  postMessage(layoutGraph(nodes, edges, { groups, direction }));
});
// The page can send its work now.
postMessage(null);
