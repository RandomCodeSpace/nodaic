import { countText } from '@nodaic/ui/internal';

/** The texts that the graph has of its own. */
export const english = {
  actualSize: 'Zoom to 100%',
  connected: (from: string, to: string): string => `Connected ${from} to ${to}.`,
  connecting: (from: string): string =>
    `Go to the node that ${from} must connect to, and press Enter. Press Escape to stop.`,
  contents: 'Nodes and connections',
  controls: 'View',
  deleted: (count: number): string =>
    count === 1 ? 'Deleted 1 item.' : `Deleted ${countText(count)} items.`,
  copySource: 'Copy the text of the diagram',
  diagram: 'Diagram',
  /** The name of each kind. The other kinds are only a diagram. */
  diagrams: {
    flowchart: 'Flowchart',
    sequence: 'Sequence diagram',
    class: 'Class diagram',
    state: 'State diagram',
    er: 'Data model',
    gantt: 'Schedule',
    pie: 'Pie chart',
    mindmap: 'Mind map',
    timeline: 'Timeline',
    gitGraph: 'Git history',
    quadrantChart: 'Quadrant chart',
    xychart: 'Chart',
    sankey: 'Flow of amounts',
    block: 'Block diagram',
    packet: 'Packet',
    kanban: 'Board',
    architecture: 'Architecture',
    radar: 'Radar chart',
    journey: 'Journey',
    requirement: 'Requirements',
    c4: 'System context',
    treemap: 'Treemap',
  },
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
  noWorker: 'It is too large for this page.',
  largeView: 'Large view',
  /** What a screen reader says for a diagram without a name of its own. */
  named: (kind: string, title: string | undefined, steps: number | undefined): string => {
    const count = steps === undefined ? '' : steps === 1 ? ', 1 step' : `, ${String(steps)} steps`;
    return title ? `${kind}: ${title}${count}` : `${kind}${count}`;
  },
  moved: (name: string, x: number, y: number): string => `Moved ${name} to ${String(x)}, ${String(y)}.`,
  noDiagram: 'The first line must say the kind of the diagram.',
  node: 'node',
  notDrawn: (reason: string): string => `The diagram could not be drawn: ${reason}`,
  notLoaded: 'Its code did not load. Load the page again.',
  notYet: 'not used yet',
  resetLayout: 'Reset layout',
  resetView: 'Reset view',
  selected: 'selected',
  some: (shown: number, inView: number, all: number): string =>
    `This list has ${countText(shown)} nodes. ${countText(inView)} of the ${countText(all)} nodes of the graph are in the view.`,
  source: 'Text of the diagram',
  tooLong: (most: number): string => `The text has more than ${String(most)} characters.`,
  tooSlow: (seconds: number): string => `It needs more than ${String(seconds)} seconds.`,
  /** The three ways to see a diagram */
  views: { live: 'Live', picture: 'Picture', source: 'Text' },
  viewsOf: 'Show the diagram as',
  zoomHint: (key: string): string => `Hold ${key} and scroll to zoom`,
  zoomIn: 'Zoom in',
  zoomOut: 'Zoom out',
};

export type GraphWords = typeof english;
