import type { GraphWords } from '../words.ts';
import type { Loaded } from './load.ts';

export type DiagramKind = keyof GraphWords['diagrams'];

/** The first word of a diagram, for each kind. The code of a kind comes later, and the head needs the name at once. */
const words: Partial<Record<string, DiagramKind>> = {
  graph: 'flowchart',
  flowchart: 'flowchart',
  'flowchart-elk': 'flowchart',
  sequencediagram: 'sequence',
  classdiagram: 'class',
  statediagram: 'state',
  erdiagram: 'er',
  gantt: 'gantt',
  pie: 'pie',
  mindmap: 'mindmap',
  timeline: 'timeline',
  gitgraph: 'gitGraph',
  quadrantchart: 'quadrantChart',
  xychart: 'xychart',
  sankey: 'sankey',
  block: 'block',
  packet: 'packet',
  kanban: 'kanban',
  architecture: 'architecture',
  radar: 'radar',
  journey: 'journey',
  requirement: 'requirement',
  requirementdiagram: 'requirement',
  c4context: 'c4',
  c4container: 'c4',
  c4component: 'c4',
  c4dynamic: 'c4',
  c4deployment: 'c4',
  treemap: 'treemap',
};

/** A line that starts a diagram */
export const firstWord = new RegExp(`^[ \\t]*(?:${Object.keys(words).join('|')})\\b`, 'im');

/** The text without the settings at its start, without comments and without the marks of a code block */
export function bodyOf(text: string): string {
  return text
    .slice(0, 20_000)
    .replace(/^\s*```.*\n/, '')
    .replace(/^\s*---[ \t]*\n(?:(?![ \t]*---).*\n)*?[ \t]*---[ \t]*\n/, '')
    .replaceAll(/%%\{[\s\S]*?\}%%/g, '')
    .replaceAll(/^[ \t]*%%.*$/gm, '')
    .trimStart();
}

export function kindOf(text: string): DiagramKind | undefined {
  const [, word = ''] = /^([\w-]+)/.exec(bodyOf(text)) ?? [];
  const name = word.toLowerCase();
  return words[name] ?? words[name.replace(/-(?:beta|v2)$/, '')];
}

/** What a screen reader says: the name of the application, or the kind with the title and the number of steps. */
export function spokenName(
  text: string,
  loaded: Loaded | undefined,
  own: string | undefined,
  all: GraphWords,
): string {
  if (own) return own;
  const kind = kindOf(text);
  const name = kind ? all.diagrams[kind] : all.diagram;
  if (!loaded) return name;
  if ('drawing' in loaded) return all.named(name, loaded.drawing.label, undefined);
  return all.named(name, loaded.chart.label, loaded.chart.nodes.length);
}
