import { Diff, type DiffHunk, type DiffLine } from '@nodaic/ui';
import type { ReactElement } from 'react';
import './large.css';

/** 250 hunks with 20 changed lines each. */
const hunks: DiffHunk[] = Array.from({ length: 250 }, (_, index) => {
  const start = index * 40 + 1;
  const lines = Array.from({ length: 10 }, (_line, at): DiffLine[] => {
    const name = `value${String(start + at)}`;
    return [
      { kind: 'removed', text: `const ${name} = read('${name}');` },
      { kind: 'added', text: `const ${name} = await load('${name}');` },
    ];
  });
  return { oldStart: start, newStart: start, title: `part ${String(index + 1)}`, lines: lines.flat() };
});

export default function Large(): ReactElement {
  return <Diff path="src/values.ts" hunks={hunks} scroll="box" className="large-diff" />;
}
