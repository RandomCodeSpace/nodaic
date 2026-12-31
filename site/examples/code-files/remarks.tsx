import { CodeFiles, LineRemark, LineRemarkField, type CodeFile, type CodePlace } from '@nodaic/ui';
import { useState, type ReactElement } from 'react';

const files: CodeFile[] = [
  {
    path: 'src/limits.ts',
    hunks: [
      {
        oldStart: 3,
        newStart: 3,
        title: 'const limits',
        lines: [
          { kind: 'context', text: 'export const limits = {' },
          { kind: 'removed', text: '  size: 10,' },
          { kind: 'added', text: '  size: 25,' },
          { kind: 'added', text: '  time: 60,' },
          { kind: 'context', text: '};' },
        ],
      },
    ],
  },
];

interface Remark extends CodePlace {
  text: string;
  isOpen: boolean;
}

const first: Remark[] = [
  { id: 'a', path: 'src/limits.ts', side: 'new', line: 4, text: 'Is 25 enough for a video?', isOpen: false },
  { id: 'b', path: 'src/limits.ts', side: 'new', line: 90, text: 'Use a longer name.', isOpen: false },
];

export default function Remarks(): ReactElement {
  const [remarks, setRemarks] = useState(first);
  const change = (id: string, next: Partial<Remark>): void =>
    setRemarks(remarks.map((remark) => (remark.id === id ? { ...remark, ...next } : remark)));
  const remove = (id: string): void => setRemarks(remarks.filter((remark) => remark.id !== id));
  return (
    <CodeFiles
      label="Changes"
      files={files}
      onLinesPress={(lines) =>
        setRemarks([...remarks, { ...lines, id: crypto.randomUUID(), text: '', isOpen: true }])
      }
      places={remarks}
      renderPlace={({ id, line }, isLost) => {
        const remark = remarks.find((each) => each.id === id);
        if (!remark) return null;
        return remark.isOpen ? (
          <LineRemarkField
            label={`Remark on line ${String(line)}`}
            placeholder="What do you think?"
            value={remark.text}
            onValueChange={(text) => change(id, { text })}
            onAdd={() => change(id, { isOpen: false })}
            onCancel={() => remove(id)}
          />
        ) : (
          <LineRemark
            text={remark.text}
            reason={isLost ? `Line ${String(line)} went away.` : undefined}
            onEdit={() => change(id, { isOpen: true })}
            onRemove={() => remove(id)}
          />
        );
      }}
    />
  );
}
