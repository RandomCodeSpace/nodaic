import { Checkbox, CodeFiles, LineRemark, LineRemarkField, type CodeFile, type CodePlace } from '@nodaic/ui';
import { useState, type ReactElement } from 'react';
import './panel.css';

const files: readonly CodeFile[] = [
  {
    path: 'config/server.yml',
    hunks: [
      {
        oldStart: 41,
        newStart: 41,
        lines: [
          { kind: 'context', text: 'server:' },
          { kind: 'removed', text: '  timeout: 30' },
          { kind: 'added', text: '  timeout: 120' },
          { kind: 'added', text: '  retries: 3' },
          { kind: 'context', text: '  port: 8080' },
        ],
      },
    ],
  },
  {
    path: 'docs/operations/limits.md',
    status: 'added',
    hunks: [
      {
        oldStart: 0,
        newStart: 1,
        lines: [
          { kind: 'added', text: '# Limits' },
          { kind: 'added', text: '' },
          { kind: 'added', text: 'A request can wait for two minutes.' },
        ],
      },
    ],
  },
];

const withMark = (file: CodeFile, viewed: boolean): CodeFile => ({ ...file, viewed });

interface Remark extends CodePlace {
  text: string;
  isOpen: boolean;
}

const first: readonly Remark[] = [
  { id: 'a', path: 'config/server.yml', side: 'new', line: 42, text: 'Is 60 not sufficient?', isOpen: false },
];

export default function Sheet(): ReactElement {
  const [viewed, setViewed] = useState<readonly string[]>([]);
  const [remarks, setRemarks] = useState(first);
  const mark = ({ path }: CodeFile): ReactElement => (
    <Checkbox
      aria-label={`Viewed ${path}`}
      checked={viewed.includes(path)}
      onCheckedChange={(isOn) => setViewed(isOn ? [...viewed, path] : viewed.filter((each) => each !== path))}
    >
      Viewed
    </Checkbox>
  );
  const change = (id: string, next: Partial<Remark>): void =>
    setRemarks((all) => all.map((remark) => (remark.id === id ? { ...remark, ...next } : remark)));
  const remove = (id: string): void => setRemarks((all) => all.filter((remark) => remark.id !== id));
  return (
    <section className="code-files-panel" aria-label="Changes">
      <CodeFiles
        label="The changes"
        variant="sheet"
        files={files.map((file) => withMark(file, viewed.includes(file.path)))}
        aside={mark}
        onLinesPress={(lines) =>
          setRemarks([...remarks, { ...lines, id: crypto.randomUUID(), text: '', isOpen: true }])
        }
        places={remarks}
        renderPlace={({ id, line }) => {
          const remark = remarks.find((each) => each.id === id);
          if (!remark) return null;
          return remark.isOpen ? (
            <LineRemarkField
              label={`Remark on line ${String(line)}`}
              addLabel="Add to the remarks"
              value={remark.text}
              onValueChange={(text) => change(id, { text })}
              onAdd={() => change(id, { isOpen: false })}
              onCancel={() => remove(id)}
            />
          ) : (
            <LineRemark
              text={remark.text}
              detail="Not sent yet"
              onEdit={() => change(id, { isOpen: true })}
              onRemove={() => remove(id)}
            />
          );
        }}
      />
    </section>
  );
}
