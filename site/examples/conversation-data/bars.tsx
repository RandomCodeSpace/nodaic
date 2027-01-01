import { Conversation, type Entry } from '@nodaic/chat/next';
import { EditIcon, FileIcon, SystemIcon, UsersIcon } from '@nodaic/ui';
import type { ReactElement } from 'react';
import './conversation-data.css';

const second = 1000;
const entries: Entry[] = [
  {
    kind: 'turn',
    id: 'turn',
    text: 'Two colors changed',
    took: 660 * second,
    open: true,
    scale: { length: 660 * second },
    head: { text: '4 steps', failed: '1 failed', from: '14:01', to: '14:12', total: '11m' },
    steps: [
      {
        kind: 'step',
        id: 'read',
        icon: <FileIcon />,
        action: 'Read',
        subject: 'theme/colors.css',
        file: true,
        took: 20 * second,
        bar: { at: 0, took: 20 * second },
      },
      {
        kind: 'step',
        id: 'check',
        icon: <SystemIcon />,
        action: 'Ran',
        subject: 'pnpm contrast',
        code: true,
        state: 'failed',
        result: '10 passed',
        failed: '2 failed',
        took: 40 * second,
        bar: { at: 60 * second, took: 40 * second },
      },
      { kind: 'line', id: 'pause', text: '3m waiting for your answer' },
      {
        kind: 'step',
        id: 'agent',
        icon: <UsersIcon />,
        action: 'Asked',
        subject: 'an agent for the dark look',
        took: 300 * second,
        bar: { at: 290 * second, took: 300 * second },
        steps: [
          {
            kind: 'step',
            id: 'edit',
            icon: <EditIcon />,
            action: 'Changed',
            subject: 'theme/dark.css',
            file: true,
            added: 12,
            removed: 3,
            bar: { at: 400 * second, took: 60 * second, tone: 'success' },
          },
        ],
      },
    ],
  },
];

export default function Bars(): ReactElement {
  return (
    <div className="example-conversation-data">
      <Conversation label="Colors" entries={entries} />
    </div>
  );
}
