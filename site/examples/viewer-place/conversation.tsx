import { Conversation, type Entry } from '@nodaic/chat/next';
import { markdown } from '@nodaic/chat/markdown';
import { ImageStrip, RailButton, Row, RowList, Stack, ViewerPlace, Workspace } from '@nodaic/ui';
import type { ReactElement } from 'react';
import { pictures } from '../lightbox/pictures.ts';
import '../workspace/workspace.css';

const entries: Entry[] = [
  { kind: 'user', id: 'first', text: 'Which runs of the release failed?' },
  {
    kind: 'answer',
    id: 'first-answer',
    text: 'One run of four failed:\n\n- Build: passed\n- Types: passed\n- Tests: **failed**\n- Pictures: passed',
  },
  { kind: 'user', id: 'second', text: 'Show me the list and the log.' },
  {
    kind: 'answer',
    id: 'second-answer',
    text: 'Press a picture. It opens in the place of this conversation.',
  },
  { kind: 'own', id: 'pictures', height: 120 },
];
const images = pictures.map(({ src, alt }, index) => ({
  src,
  alt,
  fileName: ['runs.svg', 'log.svg'][index],
  original: src,
}));

// Outside of the component, so that it is always the same function.
const own = (): ReactElement => <ImageStrip label="Pictures of the runs" images={images} />;

export default function ConversationInPlace(): ReactElement {
  return (
    <Workspace
      className="example-workspace"
      sidebar={{
        label: 'Threads',
        rail: <RailButton />,
        content: (
          <Stack padding="s">
            <RowList label="Threads">
              <Row chosen onClick={() => undefined}>
                Release
              </Row>
              <Row onClick={() => undefined}>Notes</Row>
            </RowList>
          </Stack>
        ),
      }}
    >
      <ViewerPlace>
        <Conversation label="Release" entries={entries} format={markdown} own={own} />
      </ViewerPlace>
    </Workspace>
  );
}
