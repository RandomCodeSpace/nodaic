import { Diff, type DiffComment, type DiffDraft, type DiffHunk } from '@nodaic/ui';
import { useState, type ReactElement } from 'react';

const hunks: DiffHunk[] = [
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
];

const first: DiffComment[] = [
  { id: 'size', side: 'new', line: 4, text: 'Is 25 enough for a video?' },
  { id: 'name', side: 'new', line: 90, text: 'Use a longer name.', lostReason: 'The line went away.' },
];

export default function Comments(): ReactElement {
  const [comments, setComments] = useState(first);
  const [drafts, setDrafts] = useState<readonly DiffDraft[]>([]);
  return (
    <Diff
      path="src/limits.ts"
      hunks={hunks}
      comments={comments}
      drafts={drafts}
      onDraftsChange={setDrafts}
      onCommentAdd={({ id, side, line, text }) => {
        setComments([...comments, { id: `${id} ${text}`, side, line, text, detail: 'Not sent yet' }]);
        setDrafts(drafts.filter((draft) => draft.id !== id));
      }}
      commentPlaceholder="What do you think?"
      onCommentRemove={({ id }) => setComments(comments.filter((comment) => comment.id !== id))}
    />
  );
}
