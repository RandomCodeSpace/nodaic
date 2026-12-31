import { Conversation, type Entry } from '@nodaic/chat/next';
import { markdown } from '@nodaic/chat/markdown';
import type { ReactElement } from 'react';
import './conversation-data.css';

const questions = [
  'Which orders are late?',
  'Why is order 1043 late?',
  'Write to the customer.',
  'Is the stock correct now?',
  'What do we order for January?',
  'Compare it with last year.',
];
const answers = [
  '**Three orders are late.** The oldest one waits since Monday.\n\n- 1043: a part is missing\n- 1051: the address is wrong\n- 1060: the driver was ill',
  '**A part is missing.** The supplier sends it on Thursday, so the order can leave on Friday.',
  '**The message is ready.** It says the new day and offers a different color that is in stock.',
  '**Two numbers were wrong.** I corrected them, and the list agrees with the shelves now.',
  '**Forty lamps and twelve tables.** Both sell better in January than in December.',
  '**It is 8 % more than last year.** Lamps grew, and chairs stayed the same.',
];
const entries: Entry[] = questions.flatMap((text, at): Entry[] => [
  { kind: 'user', id: `question-${String(at)}`, text },
  { kind: 'answer', id: `answer-${String(at)}`, text: answers[at] ?? '' },
  { kind: 'turn', id: `turn-${String(at)}`, took: 12_000 + at * 3000 },
]);

export default function Rail(): ReactElement {
  return (
    <div className="example-conversation-data">
      <Conversation label="Orders" entries={entries} format={markdown} rail />
    </div>
  );
}
