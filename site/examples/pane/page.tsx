import { Button, IconButton, Pane, PanePage, SearchIcon, TaskList } from '@nodaic/ui';
import { useRef, useState, type ReactElement } from 'react';
import './pane.css';

export default function Page(): ReactElement {
  const [open, setOpen] = useState(false);
  const opener = useRef<HTMLButtonElement>(null);
  return (
    <div className="example-pane example-pane-high">
      <p>The content of the page</p>
      <Pane label="Tasks of the day">
        {open ? (
          <PanePage
            title="Tasks"
            onBack={() => setOpen(false)}
            opener={opener}
            tools={
              <IconButton label="Search" size="small" variant="quiet" tone="neutral">
                <SearchIcon />
              </IconButton>
            }
          >
            <div className="example-pane-content">
              <TaskList
                label="Tasks"
                tasks={[
                  { id: 'read', title: 'Read the template', state: 'done' },
                  { id: 'check', title: 'Check the contrast', state: 'running' },
                ]}
              />
            </div>
          </PanePage>
        ) : (
          <div className="example-pane-content">
            <Button ref={opener} onClick={() => setOpen(true)}>
              2 tasks
            </Button>
          </div>
        )}
      </Pane>
    </div>
  );
}
