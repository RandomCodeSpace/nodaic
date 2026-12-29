import type { DiffHunk, DiffLine } from '../packages/ui/src/index.ts';
export const words = [
  'session',
  'store',
  'minutes',
  'expires',
  'await',
  'config',
  'render',
  'const value =',
  'return next;',
  'if (ready) {',
  '}',
  'user.name',
  '"a longer text in quotes"',
  'limit + 1',
  'for (const item of items)',
  '// a comment about the reason',
];
let seed = 7;
const r = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const text = () =>
  '\t'.repeat(Math.floor(r() * 3)) +
  Array.from({ length: 2 + Math.floor(r() * 8) }, () => words[Math.floor(r() * words.length)]).join(' ');
export function big(changed: number): DiffHunk[] {
  const hunks: DiffHunk[] = [];
  let o = 1,
    n = 1,
    c = 0;
  while (c < changed) {
    o += 20;
    n += 20;
    const lines: DiffLine[] = [];
    const h: DiffHunk = { oldStart: o, newStart: n, title: 'function part' + hunks.length + '()', lines };
    for (let k = 0; k < 6 && c < changed; k++) {
      for (let i = 0; i < 3; i++) {
        lines.push({ kind: 'context', text: text() });
        o++;
        n++;
      }
      const m = 1 + Math.floor(r() * 6);
      const olds = Array.from({ length: m }, text);
      for (const t of olds) {
        lines.push({ kind: 'removed', text: t });
        o++;
        c++;
      }
      for (const t of olds) {
        lines.push({ kind: 'added', text: t.replace('store', 'database').replace('limit + 1', 'limit + 2') });
        n++;
        c++;
      }
    }
    hunks.push(h);
  }
  return hunks;
}
