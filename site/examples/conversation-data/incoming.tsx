import { Conversation, type Entry } from '@nodaic/chat/next';
import { markdown } from '@nodaic/chat/markdown';
import { SystemIcon } from '@nodaic/ui';
import type { ReactElement } from 'react';
import './conversation-data.css';

const entries: Entry[] = [
  {
    kind: 'user',
    id: 'question',
    text: 'Move the report to the new server. Check all links of the guide at the same time, and tell me which of them are broken. If a page has no new address yet, leave it as it is and write its name into the list.',
  },
  { kind: 'answer', id: 'start', text: 'A second agent checks the links. I move the report now.' },
  {
    kind: 'incoming',
    id: 'links',
    sender: { name: 'Link check', icon: <SystemIcon />, opens: true },
    text: '**63 links**, and one is broken.\n\nThe page `guide/report.md` leads to a title that is gone.\n\nAll others are correct.',
    time: '2027-01-01T10:05',
  },
  { kind: 'answer', id: 'end', text: 'I corrected the link. The report is on the new server.' },
];

export default function Incoming(): ReactElement {
  return (
    <div className="example-conversation-data">
      <Conversation
        label="Move the report"
        entries={entries}
        format={markdown}
        userFormat={markdown}
        messageLines={2}
      />
    </div>
  );
}
