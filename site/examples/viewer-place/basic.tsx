import {
  ImageStrip,
  RailButton,
  Row,
  RowList,
  Stack,
  Text,
  TextInput,
  ViewerPlace,
  Workspace,
} from '@nodaic/ui';
import { useState, type ReactElement } from 'react';
import { pictures } from '../lightbox/pictures.ts';
import '../workspace/workspace.css';

const images = pictures.map(({ src, alt }, index) => ({
  src,
  alt,
  fileName: `release-${String(index + 1)}.svg`,
  facts: '1 KB',
  download: src,
}));

export default function PicturesInPage(): ReactElement {
  const [text, setText] = useState('');
  return (
    <Workspace
      className="example-workspace"
      sidebar={{
        label: 'Pages',
        rail: <RailButton />,
        content: (
          <Stack padding="s">
            <RowList label="Pages">
              <Row chosen onClick={() => undefined}>
                Release
              </Row>
              <Row onClick={() => undefined}>Notes</Row>
            </RowList>
          </Stack>
        ),
      }}
    >
      <ViewerPlace
        foot={
          <TextInput
            aria-label="Message"
            placeholder="Write a message"
            value={text}
            onChange={(event) => setText(event.currentTarget.value)}
          />
        }
      >
        <Stack padding="m" gap="s">
          <RailButton />
          <Text>The pictures of the release. Press one of them.</Text>
          <ImageStrip label="Pictures" images={images} />
        </Stack>
      </ViewerPlace>
    </Workspace>
  );
}
