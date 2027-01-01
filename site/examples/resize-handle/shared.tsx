import { Button, ResizeHandle, Stack, Text, Workspace } from '@nodaic/ui';
import { useState, type ReactElement } from 'react';
import './resize-handle.css';

const folders = (
  <Stack padding="s" gap="s">
    <Text>Inbox</Text>
    <Text>Sent</Text>
  </Stack>
);

export default function Mail(): ReactElement {
  const [width, setWidth] = useState(280);
  const [beside, setBeside] = useState(true);
  return (
    <Stack gap="s">
      <Stack direction="row">
        <Button onClick={() => setBeside(!beside)}>{beside ? 'Show only the list' : 'Show a message'}</Button>
      </Stack>
      {beside ? (
        <Workspace
          className="example-list-page"
          sidebar={{ label: 'Folders', content: folders, size: width, onSizeChange: setWidth }}
        >
          <Stack padding="m">
            <Text>A message</Text>
          </Stack>
        </Workspace>
      ) : (
        <div
          id="folders"
          className="example-list"
          ref={(node) => {
            if (node) node.style.inlineSize = `${String(width)}px`;
          }}
        >
          {folders}
          <ResizeHandle
            label="Folders"
            controls="folders"
            value={width}
            onValueChange={setWidth}
            min={240}
            max={560}
            normal={320}
          />
        </div>
      )}
    </Stack>
  );
}
