import { Button, Field, TextInput, type Answer } from '@nodaic/ui';
import { useState, type ReactElement } from 'react';

export default function Project(): ReactElement {
  const [name, setName] = useState('notes');
  const [answer, setAnswer] = useState<Answer | null>(null);
  const [link, setLink] = useState('https://git.example.com/notes/tree/{branch}');
  const right = link.includes('{branch}');
  return (
    <>
      <Field row label="Name" answer={answer}>
        <TextInput
          value={name}
          onChange={(event) => {
            setName(event.target.value);
            setAnswer(null);
          }}
          onBlur={() =>
            setAnswer({
              kind: 'saved',
              onUndo: () => {
                setName('notes');
                setAnswer(null);
              },
            })
          }
        />
      </Field>
      <Field
        row
        label="Branch link"
        hint="{branch} is the name of the branch."
        error={right ? undefined : 'Not saved. The link needs {branch}.'}
        action={
          <Button size="tiny" variant="quiet" tone="info">
            Find it in the project
          </Button>
        }
      >
        <TextInput type="url" value={link} onChange={(event) => setLink(event.target.value)} />
      </Field>
    </>
  );
}
