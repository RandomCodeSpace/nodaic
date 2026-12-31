import {
  CodeFiles,
  LineRemark,
  LineRemarkField,
  type CodeFile,
  type CodeGone,
  type CodePlace,
  type CodeRange,
  type CodeReverted,
} from '@nodaic/ui';
import { useState, type ReactElement } from 'react';

const path = 'theme.css';
/** The unchanged lines and the changes, in their order. */
const parts: readonly { old: readonly string[]; now?: readonly string[] }[] = [
  { old: ['/* The colors and the type of the site. */', '@layer theme;', ':root {'] },
  {
    old: ['  --muted: #999;', '  --link: #4a90d9;'],
    now: ['  --muted: #6b6560;', '  --link: #1f5fa8;'],
  },
  { old: ['  --paper: #fffdf8;', '  --ink: #24201c;', '}', '', 'body {', '  margin: 0 auto;'] },
  { old: ['  outline: none;'], now: [] },
  { old: ['  color: var(--ink);', '}'] },
];

/** The file as it is, if some changes were taken back. */
function fileOf(isBack: (oldStart: number) => boolean): CodeFile {
  const code: string[] = [];
  const addedLines: CodeRange[] = [];
  const gone: CodeGone[] = [];
  let oldStart = 1;
  for (const { old, now } of parts) {
    if (now && !isBack(oldStart)) {
      gone.push({ before: code.length + 1, lines: old });
      if (now.length > 0) addedLines.push([code.length + 1, code.length + now.length]);
      code.push(...now);
    } else code.push(...old);
    oldStart += old.length;
  }
  return { path, code, addedLines, gone };
}

export default function Changes(): ReactElement {
  const [reverted, setReverted] = useState<readonly CodeReverted[]>([]);
  const [places, setPlaces] = useState<readonly CodePlace[]>([]);
  const [texts, setTexts] = useState<Readonly<Record<string, string>>>({});
  const [added, setAdded] = useState<readonly string[]>([]);
  const remove = (id: string): void => {
    setPlaces(places.filter((place) => place.id !== id));
    setAdded(added.filter((each) => each !== id));
    setTexts({ ...texts, [id]: '' });
  };
  return (
    <CodeFiles
      label="The file"
      variant="sheet"
      files={[fileOf((oldStart) => reverted.some(({ line }) => line === oldStart))]}
      defaultGoneOpen
      hunkActions={({ oldStart, newStart, lines }) => {
        const plus = lines.filter(({ kind }) => kind === 'added').length;
        const minus = lines.length - plus;
        const id = String(oldStart);
        return [
          {
            label: 'Comment',
            onClick: () => {
              if (places.some((place) => place.id === id)) return;
              const line =
                plus > 0
                  ? { side: 'new' as const, line: newStart + plus - 1 }
                  : { side: 'old' as const, line: oldStart + minus - 1 };
              setPlaces([...places, { id, path, ...line }]);
            },
          },
          {
            label: 'Revert',
            onClick: () =>
              setReverted([...reverted, { id, path, line: oldStart, added: plus, removed: minus }]),
          },
        ];
      }}
      reverted={reverted}
      onUndoRevert={({ id }) => setReverted(reverted.filter((part) => part.id !== id))}
      places={places}
      renderPlace={({ id }) =>
        added.includes(id) ? (
          <LineRemark text={texts[id] ?? ''} onRemove={() => remove(id)} />
        ) : (
          <LineRemarkField
            label="Remark on this change"
            value={texts[id] ?? ''}
            onValueChange={(text) => setTexts({ ...texts, [id]: text })}
            onAdd={() => setAdded([...added, id])}
            onCancel={() => remove(id)}
          />
        )
      }
    />
  );
}
