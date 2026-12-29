import { Toolbar } from '@nodaic/ui';
import { useState, type ReactElement } from 'react';

export default function LogTools(): ReactElement {
  const [wrap, setWrap] = useState(true);
  const [time, setTime] = useState(false);
  return (
    <Toolbar
      label="Log view"
      options={[
        { label: 'Wrap lines', pressed: wrap, onClick: () => setWrap(!wrap) },
        { label: 'Show time', pressed: time, onClick: () => setTime(!time) },
      ]}
    />
  );
}
