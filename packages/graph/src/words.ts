/** The texts that the graph has of its own. */
export const english = {
  actualSize: 'Zoom to 100%',
  connected: (from: string, to: string): string => `Connected ${from} to ${to}.`,
  connecting: (from: string): string =>
    `Go to the node that ${from} must connect to, and press Enter. Press Escape to stop.`,
  contents: 'Nodes and connections',
  controls: 'View',
  deleted: (count: number): string => (count === 1 ? 'Deleted 1 item.' : `Deleted ${String(count)} items.`),
  diagram: 'Diagram',
  disconnected: (from: string, to: string): string => `Deleted the connection from ${from} to ${to}.`,
  fit: 'Fit',
  group: 'group',
  goesTo: (names: string): string => `Goes to ${names}.`,
  help: 'Go from node to node with the arrow keys. Press Enter to select a node. Hold Alt and press an arrow key to move the view. Press plus or minus to zoom, and 0 to see the complete graph.',
  helpConnect: 'Press C to connect the node to a different node, or to delete that connection.',
  helpDelete: 'Press Delete to delete what is selected.',
  helpMove: 'Hold Shift and press an arrow key to move the node.',
  inGroup: (name: string): string => `in ${name}`,
  /** What a node is. */
  kinds: {
    decision: 'decision',
    store: 'store',
    terminal: 'start or end',
    circle: 'start or end',
    'double-circle': 'start or end',
    document: 'document',
    data: 'input or output',
    subroutine: 'subroutine',
    preparation: 'preparation',
    manual: 'manual step',
  },
  moved: (name: string, x: number, y: number): string => `Moved ${name} to ${String(x)}, ${String(y)}.`,
  node: 'node',
  notYet: 'not used yet',
  selected: 'selected',
  some: (shown: number, inView: number, all: number): string =>
    `This list has ${String(shown)} nodes. ${String(inView)} of the ${String(all)} nodes of the graph are in the view.`,
  zoomHint: (key: string): string => `Hold ${key} and scroll to zoom`,
  zoomIn: 'Zoom in',
  zoomOut: 'Zoom out',
};

export type GraphWords = typeof english;
