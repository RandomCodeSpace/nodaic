import { Button, List, ListCell, ListItem } from '@nodaic/ui';
import { useState, type ReactElement } from 'react';

const copies = [
  { name: 'Redraw', path: 'app/redraw', state: '2 files not saved', size: 1.9 },
  { name: 'Terminal line', path: 'app/terminal-line', state: 'All saved', size: 1.7 },
  { name: 'Colors', path: 'app/colors', state: 'All saved', size: 0.4 },
];

export default function Copies(): ReactElement {
  const [asks, setAsks] = useState<string | null>(null);
  const [removed, setRemoved] = useState<readonly string[]>([]);
  const [gone, setGone] = useState<readonly string[]>([]);
  const remove = (name: string): void => {
    setAsks(null);
    setRemoved([...removed, name]);
  };
  return (
    <List columns aria-label="Working copies">
      {copies
        .filter(({ name }) => !gone.includes(name))
        .map(({ name, path, state, size }) => (
          <ListItem
            key={name}
            title={name}
            cells={
              <>
                <ListCell width="l" {...(state === 'All saved' ? undefined : { tone: 'warning' })}>
                  {state}
                </ListCell>
                <ListCell width="s" numeric share={size / 1.9}>
                  {size} GB
                </ListCell>
              </>
            }
            actions={
              <Button size="small" aria-label={`Remove ${name}`} onClick={() => setAsks(name)}>
                Remove
              </Button>
            }
            question={
              asks === name
                ? {
                    title: `The folder ${path} goes away.`,
                    actions: (
                      <Button size="small" variant="primary" tone="danger" onClick={() => remove(name)}>
                        Remove it
                      </Button>
                    ),
                    onCancel: () => setAsks(null),
                  }
                : null
            }
            gone={
              removed.includes(name)
                ? {
                    text: `Removed, ${String(size)} GB are free again`,
                    onUndo: () => setRemoved(removed.filter((one) => one !== name)),
                    onEnd: () => setGone([...gone, name]),
                  }
                : null
            }
          >
            {path}
          </ListItem>
        ))}
    </List>
  );
}
