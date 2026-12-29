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
export function big(changed: number, context = 3): DiffHunk[] {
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
      for (let i = 0; i < context; i++) {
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

/** The hunks as the text of git. */
export function patchOf(hunks: DiffHunk[]): string {
  const sign = { context: ' ', added: '+', removed: '-', 'no-newline': '\\ No newline' };
  const text = hunks.map((h) => {
    const count = (kind: string) => h.lines.filter((l) => l.kind === 'context' || l.kind === kind).length;
    return [
      `@@ -${h.oldStart},${count('removed')} +${h.newStart},${count('added')} @@ ${h.title}`,
      ...h.lines.map((l) => sign[l.kind] + (l.text ?? '')),
    ].join('\n');
  });
  return `diff --git a/src/a.ts b/src/a.ts\n--- a/src/a.ts\n+++ b/src/a.ts\n${text.join('\n')}\n`;
}
/** 5,000 changed lines, and as many unchanged ones as fit into 1 MiB. */
export function mebibyte(): string {
  let last = '';
  for (let context = 3; ; context++) {
    seed = 7;
    const next = patchOf(big(5000, context));
    if (new Blob([next]).size > 1024 * 1024) return last;
    last = next;
  }
}
