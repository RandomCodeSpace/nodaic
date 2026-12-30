import { List, ListItem, RowLinks } from '@nodaic/ui';
import type { ReactElement } from 'react';

const tasks = [
  { id: 'plan', title: 'Write the plan', text: 'Ready' },
  { id: 'rooms', title: 'Book the rooms', text: 'Waits for the plan' },
  { id: 'food', title: 'Order the food', text: 'Waits for the rooms' },
  { id: 'letters', title: 'Send the letters', text: 'Waits for the plan and the rooms' },
];

const links = [
  { from: 'plan', to: 'rooms' },
  { from: 'rooms', to: 'food' },
  { from: 'plan', to: 'letters' },
  { from: 'rooms', to: 'letters' },
];

export default function Tasks(): ReactElement {
  return (
    <RowLinks rows={tasks.map((task) => task.id)} links={links}>
      <List aria-label="Tasks">
        {tasks.map((task) => (
          <ListItem key={task.id} data-row={task.id} title={task.title}>
            {task.text}
          </ListItem>
        ))}
      </List>
    </RowLinks>
  );
}
