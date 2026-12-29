// Reads the code that an agent wrote. This runs in the Go program, which knows the parts of the design system.
import { parse } from '@babel/parser';

interface Node {
  type: string;
  loc?: { start: { line: number } };
  [key: string]: unknown;
}

interface Attribute {
  name: string;
  line: number;
  /** The value, if it is a text in the code. */
  text: string | undefined;
}

interface Found {
  /** A fault of the syntax */
  fault?: { line: number; message: string };
  imports: { from: string; name: string; local: string; line: number }[];
  elements: { name: string; line: number; attributes: Attribute[]; spread: boolean; children: boolean }[];
}

const isNode = (value: unknown): value is Node =>
  typeof value === 'object' && value !== null && 'type' in value && typeof value.type === 'string';
const nodes = (value: unknown): Node[] => (Array.isArray(value) ? value.filter(isNode) : []);
const line = (node: Node): number => node.loc?.start.line ?? 1;

function nameOf(node: unknown): string {
  if (!isNode(node)) return '';
  if (node.type === 'JSXMemberExpression') return `${nameOf(node['object'])}.${nameOf(node['property'])}`;
  if (node.type === 'JSXNamespacedName') return `${nameOf(node['namespace'])}:${nameOf(node['name'])}`;
  if (node.type === 'StringLiteral') return String(node['value']);
  return typeof node['name'] === 'string' ? node['name'] : nameOf(node['name']);
}

function textOf(value: unknown): string | undefined {
  if (!isNode(value)) return undefined;
  if (value.type === 'StringLiteral') return String(value['value']);
  if (value.type === 'JSXExpressionContainer') return textOf(value['expression']);
  return undefined;
}

function read(code: string): Found {
  const found: Found = { imports: [], elements: [] };
  let tree: unknown;
  try {
    tree = parse(code, { sourceType: 'module', plugins: ['jsx', 'typescript'] }).program;
  } catch (error) {
    const place = error instanceof Error && 'loc' in error ? error.loc : undefined;
    const at = typeof place === 'object' && place !== null && 'line' in place ? Number(place.line) : 1;
    const message = error instanceof Error ? error.message : String(error);
    return { ...found, fault: { line: at, message: message.replace(/ \(\d+:\d+\)$/, '') } };
  }
  // A list and not a function that calls itself, because an engine has a limit for calls.
  const waiting: unknown[] = [tree];
  while (waiting.length > 0) {
    const node = waiting.pop();
    if (Array.isArray(node)) {
      waiting.push(...(node as unknown[]).toReversed());
      continue;
    }
    if (!isNode(node)) continue;
    if (node.type === 'ImportDeclaration') {
      const source = node['source'];
      const from = isNode(source) ? String(source['value']) : '';
      for (const item of nodes(node['specifiers'])) {
        if (node['importKind'] === 'type' || item['importKind'] === 'type') continue;
        const name =
          item.type === 'ImportSpecifier'
            ? nameOf(item['imported'])
            : item.type === 'ImportDefaultSpecifier'
              ? 'default'
              : '*';
        found.imports.push({ from, name, local: nameOf(item['local']), line: line(item) });
      }
      if (nodes(node['specifiers']).length === 0)
        found.imports.push({ from, name: '', local: '', line: line(node) });
      continue;
    }
    if (node.type === 'JSXElement') {
      const opening = node['openingElement'];
      if (isNode(opening)) {
        const attributes = nodes(opening['attributes']);
        found.elements.push({
          name: nameOf(opening['name']),
          line: line(opening),
          spread: attributes.some((item) => item.type === 'JSXSpreadAttribute'),
          children: nodes(node['children']).some(
            (item) => item.type !== 'JSXText' || String(item['value']).trim() !== '',
          ),
          attributes: attributes
            .filter((item) => item.type === 'JSXAttribute')
            .map((item) => ({ name: nameOf(item['name']), line: line(item), text: textOf(item['value']) })),
        });
      }
    }
    for (const [key, value] of Object.entries(node).toReversed())
      if (key !== 'loc' && typeof value === 'object' && value !== null) waiting.push(value);
  }
  return found;
}

Object.assign(globalThis, { read: (code: string) => JSON.stringify(read(code)) });
