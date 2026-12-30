import { Heading, List, ListItem, RowLinks, Tag, type RowLink } from '@nodaic/ui';
import type { ReactElement } from 'react';

const groups = [
  {
    title: 'This week',
    tasks: [
      { id: 'design', title: 'Draw the form', text: 'Ready', late: false },
      { id: 'server', title: 'Change the server', text: 'Late. Two tasks wait for it.', late: true },
      { id: 'words', title: 'Write the words', text: 'Waits for the form', late: false },
    ],
  },
  {
    title: 'Next week',
    tasks: [
      { id: 'page', title: 'Build the page', text: 'Waits for the form and the server', late: false },
      { id: 'test', title: 'Test it with five people', text: 'Waits for the page', late: false },
      { id: 'move', title: 'Move the old data', text: 'Waits for the server', late: false },
    ],
  },
];

const links: readonly RowLink<string>[] = [
  { from: 'design', to: 'words' },
  { from: 'design', to: 'page' },
  { from: 'server', to: 'page', tone: 'warning' },
  { from: 'server', to: 'move', tone: 'warning' },
  { from: 'page', to: 'test' },
];

export default function Plan(): ReactElement {
  return (
    <RowLinks rows={groups.flatMap(({ tasks }) => tasks.map((task) => task.id))} links={links}>
      {groups.map(({ title, tasks }) => (
        <section key={title}>
          <Heading level={3}>{title}</Heading>
          <List>
            {tasks.map(({ id, title: name, text, late }) => (
              <ListItem
                key={id}
                data-row={id}
                title={name}
                actions={late ? <Tag tone="warning">Late</Tag> : null}
              >
                {text}
              </ListItem>
            ))}
          </List>
        </section>
      ))}
    </RowLinks>
  );
}
