import { Toolbar } from '@nodaic/ui';
import { useState, type ReactElement } from 'react';

export default function CanvasTools(): ReactElement {
  const [tool, setTool] = useState('Select');
  return (
    <Toolbar
      label="Canvas tools"
      orientation="vertical"
      options={['Select', 'Move', 'Connect'].map((name) => ({
        label: name,
        pressed: tool === name,
        onClick: () => setTool(name),
      }))}
    />
  );
}
