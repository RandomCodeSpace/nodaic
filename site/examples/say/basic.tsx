import { Actions, Button, say } from '@nodaic/ui';
import { useState, type ReactElement } from 'react';

export default function CleanUp(): ReactElement {
  const [files, setFiles] = useState(3);
  return (
    <Actions>
      <Button
        onClick={(event) => {
          say(event.currentTarget, files === 0 ? 'Nothing to do' : `${String(files)} old files are gone`);
          setFiles(0);
        }}
      >
        Remove old files
      </Button>
      <Button variant="quiet" onClick={() => setFiles(3)}>
        Make old files
      </Button>
    </Actions>
  );
}
