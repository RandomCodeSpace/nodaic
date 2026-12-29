import '../packages/ui/src/styles/index.css';
import '../packages/ui/src/looks/paper-fonts.css';
import '../packages/ui/src/looks/paper.css';
import '../packages/ui/src/looks/transit-fonts.css';
import '../packages/ui/src/looks/transit.css';
import './main.css';
import { useState } from 'react';
import { createRoot } from 'react-dom/client';
import { Button, Diff, parseDiff, type DiffComment, type DiffDraft } from '../packages/ui/src/index.ts';
import { big, mebibyte } from './data.ts';
const q = new URLSearchParams(location.search);
const kind = q.get('kind') ?? 'demo';
const firstPart = kind === 'demo' || kind === 'parse';
document.documentElement.dataset.ndLook = q.get('look') ?? 'paper';
document.documentElement.dataset.ndScheme = q.get('scheme') ?? 'light';
const patch = `diff --git a/src/session.ts b/src/server/session.ts
similarity index 80%
rename from src/session.ts
rename to src/server/session.ts
--- a/src/session.ts
+++ b/src/server/session.ts
@@ -10,9 +10,11 @@ export function createSession()
 import { store } from './store';
 
 export const session = {
-\tstore: 'memory',
-\tminutes: 30,
+\tstore: 'database',
+\tminutes: 45,
+\t// The cookie goes only over a safe connection, and the browser does not give it to a script. This is a long comment that needs more than one line on the screen.
+\tsecure: true,
 };
 
 export function end(id: string) {
-\treturn store.remove(id);
+\treturn store.delete(id);
@@ -120,4 +122,3 @@ function clean()
 \tconst now = Date.now();
 \tfor (const item of store.all()) {
-\t\tif (item.old) store.remove(item.id);
 \t}
\\ No newline at end of file
`;
function Demo() {
  const [comments, setComments] = useState<readonly DiffComment[]>([
    { id: 'a', side: 'new', line: 14, text: 'Is 45 minutes safe?\nThe rule says 30.' },
    {
      id: 'b',
      side: 'new',
      line: 80,
      text: 'Use the shared clock.',
      lostReason: 'The line changed in version 3.',
    },
  ]);
  const [drafts, setDrafts] = useState<readonly DiffDraft[]>([{ side: 'old', line: 122, text: '' }]);
  const file = parseDiff(patch).files[0]!;
  return (
    <Diff
      {...file}
      aside={<Button size="small">Open the file</Button>}
      comments={comments}
      drafts={drafts}
      onDraftsChange={setDrafts}
      onCommentAdd={(d) => {
        setComments([...comments, { ...d, id: String(Math.random()) }]);
        setDrafts(drafts.filter((x) => x !== d));
      }}
      onCommentRemove={(c) => setComments(comments.filter((x) => x !== c))}
      hunkActions={(h) =>
        h.oldStart === 10
          ? [{ label: 'Revert', busy: true, onClick() {} }]
          : [
              { label: 'Copy', onClick() {} },
              { label: 'Revert', offReason: 'A different part is being reverted.', onClick() {} },
            ]
      }
    />
  );
}
const text = q.has('mib') || kind === 'parse' ? mebibyte() : '';
const parsed = text ? parseDiff(text).files[0] : undefined;
if (kind === 'parse') {
  const times = Array.from({ length: 30 }, () => {
    const start = performance.now();
    parseDiff(text);
    return performance.now() - start;
  });
  const sorted = times.slice(1).toSorted((a, b) => a - b);
  Object.assign(window, {
    parse: {
      bytes: new Blob([text]).size,
      lines: text.split('\n').length,
      added: parsed?.added,
      removed: parsed?.removed,
      first: times[0],
      median: sorted[14],
      max: sorted.at(-1),
    },
  });
}
const hunks =
  parsed?.state === 'ready'
    ? parsed.hunks
    : firstPart
      ? []
      : q.has('long')
        ? [
            {
              oldStart: 1,
              newStart: 1,
              lines: Array.from({ length: 2000 }, (_, i) => ({
                kind: 'context' as const,
                text: `line ${i + 1} end ${i % 3 ? '' : 'many words '.repeat(20)}`,
              })),
            },
          ]
        : big(Number(q.get('n') ?? 5000));
function Big({ box }: { box: boolean }) {
  const [comments, setComments] = useState<readonly DiffComment[]>([]);
  const [drafts, setDrafts] = useState<readonly DiffDraft[]>([]);
  const more = {
    comments,
    drafts,
    onDraftsChange: setDrafts,
    onCommentAdd: (d: DiffDraft) => {
      setComments([...comments, { ...d, id: String(comments.length) }]);
      setDrafts([]);
    },
  };
  return box ? (
    <Diff path="src/a.ts" hunks={hunks} scroll="box" className="box" {...more} />
  ) : (
    <Diff path="src/a.ts" hunks={hunks} {...more} />
  );
}
function Simple() {
  const [open, setOpen] = useState(-1);
  let o = 0,
    n = 0,
    i = 0;
  return (
    <div className="wrap">
      <table className="simple">
        <tbody>
          {hunks.flatMap((h) => {
            o = h.oldStart;
            n = h.newStart;
            return h.lines.flatMap((l) => {
              const at = i++;
              const row = (
                <tr key={at} className={l.kind}>
                  <td>{l.kind === 'added' ? '' : o++}</td>
                  <td>{l.kind === 'removed' ? '' : <button onClick={() => setOpen(at)}>{n++}</button>}</td>
                  <td>{l.kind === 'added' ? '+' : l.kind === 'removed' ? '-' : ''}</td>
                  <td>{l.text}</td>
                </tr>
              );
              return open === at
                ? [
                    row,
                    <tr key="open">
                      <td colSpan={4}>
                        <textarea autoFocus />
                      </td>
                    </tr>,
                  ]
                : [row];
            });
          })}
        </tbody>
      </table>
    </div>
  );
}
performance.mark('start');
createRoot(document.getElementById('root')!).render(
  firstPart ? <Demo /> : kind === 'simple' ? <Simple /> : <Big box={kind === 'box'} />,
);
