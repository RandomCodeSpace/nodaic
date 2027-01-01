import { Pane, TaskList } from '@nodaic/ui';
import type { ReactElement } from 'react';
import './pane.css';

export default function Page(): ReactElement {
  return (
    <div className="example-pane">
      <p>The content of the page</p>
      <Pane label="Work">
        <div className="example-pane-content">
          <TaskList
            label="Tasks"
            tasks={[
              { id: 'read', title: 'Read the template', state: 'done' },
              { id: 'check', title: 'Check the contrast', state: 'running' },
            ]}
          />
        </div>
      </Pane>
    </div>
  );
}
