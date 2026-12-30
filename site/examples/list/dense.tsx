import { Button, Link, List, ListItem, Tag } from '@nodaic/ui';
import type { ReactElement } from 'react';

export default function Files(): ReactElement {
  return (
    <List dense>
      <ListItem
        title={
          <Link quiet href="#contract">
            Contract.pdf
          </Link>
        }
        actions={<Tag>Read</Tag>}
      />
      <ListItem
        title={
          <Link quiet href="#invoice">
            Invoice 1482.pdf
          </Link>
        }
        actions={
          <Button size="small" aria-label="Sign Invoice 1482.pdf">
            Sign
          </Button>
        }
      />
      <ListItem
        title={
          <Link quiet href="#offer">
            Offer.pdf
          </Link>
        }
        actions={<Tag tone="success">Signed</Tag>}
      />
    </List>
  );
}
