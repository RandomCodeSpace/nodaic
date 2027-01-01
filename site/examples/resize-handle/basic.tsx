import { ResizeHandle, Text } from '@nodaic/ui';
import { useState, type ReactElement } from 'react';
import './resize-handle.css';

export default function Files(): ReactElement {
  const [width, setWidth] = useState(260);
  return (
    <div
      id="files"
      className="example-list"
      ref={(node) => {
        if (node) node.style.inlineSize = `${String(width)}px`;
      }}
    >
      <Text>Report.pdf</Text>
      <Text>Plan.md</Text>
      <ResizeHandle
        label="Files"
        controls="files"
        value={width}
        onValueChange={setWidth}
        min={180}
        max={400}
        normal={260}
      />
    </div>
  );
}
