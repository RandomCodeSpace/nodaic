import { Composer, Conversation, Message } from '@nodaic/chat';
import { Button, Heading, Stack } from '@nodaic/ui';
import { useState, type ReactElement } from 'react';
import './conversation.css';

const files = ['build.log', 'report.md', 'table.test.ts', 'table.tsx'];

export default function WithFiles(): ReactElement {
  const [open, setOpen] = useState(false);
  const [sent, setSent] = useState<readonly string[]>([]);
  return (
    <div className="example-conversation example-conversation-long">
      <Conversation
        label="Conversation with files"
        over={
          open ? (
            <section aria-label="Files">
              <Stack padding="m" align="start">
                <Heading level={3}>Files</Heading>
                <ul>
                  {files.map((name) => (
                    <li key={name}>{name}</li>
                  ))}
                </ul>
                <Button onClick={() => setOpen(false)}>Back to the messages</Button>
              </Stack>
            </section>
          ) : null
        }
        dock={
          <Composer
            label="Question about the files"
            placeholder="Ask about a file"
            onSend={(text) => setSent([...sent, text])}
          />
        }
      >
        <Message from="user" author="You">
          Which files did you change?
        </Message>
        <Message from="assistant" author="Assistant">
          <p>I changed four files. The test of the table is new.</p>
          <Button size="small" onClick={() => setOpen(true)}>
            Show the files
          </Button>
        </Message>
        {sent.map((text, index) => (
          <Message key={`${String(index)} ${text}`} from="user" author="You" state="sending">
            {text}
          </Message>
        ))}
      </Conversation>
    </div>
  );
}
