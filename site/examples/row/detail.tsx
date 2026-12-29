import { Avatar, EditIcon, CloseIcon, Row, RowList, Tag } from '@nodaic/ui';
import { useState, type ReactElement } from 'react';

export default function People(): ReactElement {
  const [last, setLast] = useState('Nobody');
  const actions = (name: string) => [
    { label: `Rename ${name}`, icon: <EditIcon />, onClick: () => setLast(name) },
    { label: `Remove ${name}`, icon: <CloseIcon />, onClick: () => setLast(name) },
  ];
  return (
    <RowList label="People">
      <Row
        mark={<Avatar name="Ada Lovelace" size="s" />}
        detail="Mathematics, London"
        end="2 min ago"
        actions={actions('Ada')}
        onClick={() => setLast('Ada')}
      >
        Ada Lovelace
      </Row>
      <Row
        mark={<Avatar name="Grace Hopper" size="s" />}
        detail="Compilers, New York"
        end={<Tag tone="attention">Waits</Tag>}
        actions={actions('Grace')}
        onClick={() => setLast('Grace')}
      >
        Grace Hopper
      </Row>
      <Row
        mark={<Avatar name="Alan Turing" size="s" />}
        detail="Logic, Manchester"
        end="Yesterday"
        onClick={() => setLast('Alan')}
      >
        Alan Turing
      </Row>
      <Row>Last press: {last}</Row>
    </RowList>
  );
}
