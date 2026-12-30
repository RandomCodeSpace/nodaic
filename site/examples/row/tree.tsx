import { Row, RowList } from '@nodaic/ui';
import { useState, type ReactElement } from 'react';

export default function Folders(): ReactElement {
  const [open, setOpen] = useState<readonly string[]>(['src']);
  const [chosen, setChosen] = useState('main.go');
  const [name, setName] = useState('main.go');
  const [renaming, setRenaming] = useState(false);
  const fold = (folder: string) => ({
    expanded: open.includes(folder),
    onExpandedChange: (expanded: boolean) =>
      setOpen(expanded ? [...open, folder] : open.filter((other) => other !== folder)),
  });
  return (
    <RowList label="Files">
      <Row size="small" {...fold('src')} end="2 files">
        src
      </Row>
      {open.includes('src') ? (
        <>
          <Row
            size="small"
            level={1}
            chosen={chosen === 'main.go'}
            onClick={() => setChosen('main.go')}
            rename={{
              label: 'Name of the file',
              value: name,
              open: renaming,
              onOpen: () => setRenaming(true),
              onDone: (value) => {
                setRenaming(false);
                // A file needs a name, so an empty text changes nothing.
                if (value) setName(value);
              },
            }}
          >
            {name}
          </Row>
          <Row size="small" level={1} chosen={chosen === 'serve.go'} onClick={() => setChosen('serve.go')}>
            serve.go
          </Row>
        </>
      ) : null}
      <Row size="small" chosen={chosen === 'README.md'} onClick={() => setChosen('README.md')}>
        README.md
      </Row>
    </RowList>
  );
}
