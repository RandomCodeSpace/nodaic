import { Composer, type ComposerLive } from '@nodaic/chat';
import { Button, CodeBlock, IconButton, Menu, MenuItem, MoreIcon, Text } from '@nodaic/ui';
import { useState, type ReactElement } from 'react';

const live: ComposerLive = {
  state: 'Permission',
  text: 'Run a command outside the project',
  time: '3m',
  tone: 'attention',
};

export default function Permission(): ReactElement {
  const [answer, setAnswer] = useState('');
  return (
    <>
      <Composer
        label="Message to the assistant"
        placeholder="Guide this turn"
        live={live}
        running
        onStop={() => setAnswer('The work stopped.')}
        start={
          <Menu
            trigger={
              <IconButton label="More">
                <MoreIcon />
              </IconButton>
            }
          >
            <MenuItem onClick={() => setAnswer('The command is in the clipboard.')}>
              Copy the command
            </MenuItem>
          </Menu>
        }
        ask={{
          id: 'reports',
          question: <CodeBlock code={'mkdir -p ~/reports\nmv totals.csv ~/reports'} />,
          note: 'In this session: every mkdir and mv command',
          no: <Button onClick={() => setAnswer('Denied.')}>Deny</Button>,
          wider: <Button onClick={() => setAnswer('Allowed in this session.')}>Allow in this session</Button>,
          yes: (
            <Button variant="primary" onClick={() => setAnswer('Allowed one time.')}>
              Allow once
            </Button>
          ),
        }}
        onSend={(text) => setAnswer(`Sent: ${text}`)}
      />
      <Text tone="neutral">{answer}</Text>
    </>
  );
}
