import { FileIcon, List, ListItem, Tag } from '@nodaic/ui';
import type { ReactElement } from 'react';

export default function Files(): ReactElement {
  return (
    <List aria-label="Files of the release">
      <ListItem title="harbor-2.4.0.tar.gz" mark={<FileIcon />} actions={<Tag>12 MB</Tag>}>
        Signed
      </ListItem>
      <ListItem title="checksums.txt" mark={<FileIcon />} actions={<Tag>1 kB</Tag>}>
        SHA-256
      </ListItem>
    </List>
  );
}
