import { Conversation, type Entry } from '@nodaic/chat/next';
import { markdown } from '@nodaic/chat/markdown';
import { CopyIcon, EditIcon, FileIcon, SystemIcon, type ItemAction } from '@nodaic/ui';
import type { ReactElement } from 'react';
import './conversation-data.css';

const entries: Entry[] = [
  { kind: 'user', id: 'question', text: 'Why is the report for March wrong?' },
  {
    kind: 'answer',
    id: 'answer',
    text: 'The sum counted the **credit notes** two times. I corrected `sum.ts`, and all tests pass:\n\n- March is now 41,200\n- February does not change',
  },
  {
    kind: 'turn',
    id: 'turn',
    took: 74_000,
    parts: [{ id: 'files', text: '1 file', added: 12, removed: 3, opens: true }],
    steps: [
      {
        kind: 'step',
        id: 'read',
        icon: <FileIcon />,
        action: 'Read',
        subject: 'sales/march.csv',
        file: true,
      },
      { kind: 'step', id: 'edit', icon: <EditIcon />, action: 'Changed', subject: 'sum.ts', file: true },
      {
        kind: 'step',
        id: 'test',
        icon: <SystemIcon />,
        action: 'Ran',
        subject: 'pnpm test',
        code: true,
        result: '14 passed',
        took: 8000,
        opens: true,
      },
    ],
  },
];

// Outside of the component, so that they are always the same functions.
const detail = (): ReactElement => <pre>14 tests passed in 8 seconds</pre>;
const actions = (entry: { kind: string; text?: string | { read: () => string } }): ItemAction[] => {
  const { kind, text } = entry;
  if (text === undefined || (kind !== 'user' && kind !== 'answer')) return [];
  const copies = typeof text === 'string' ? text : text.read();
  return [{ value: 'copy', label: 'Copy', icon: <CopyIcon />, inRow: true, copies }];
};

export default function Basic(): ReactElement {
  return (
    <div className="example-conversation-data">
      <Conversation entries={entries} format={markdown} detail={detail} actions={actions} />
    </div>
  );
}
