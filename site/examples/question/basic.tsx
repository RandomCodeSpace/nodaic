import { Button, Question, Text } from '@nodaic/ui';
import { useState, type ReactElement } from 'react';

export default function RemoveProject(): ReactElement {
  const [open, setOpen] = useState(false);
  const close = (): void => setOpen(false);
  return (
    <Question
      open={open}
      title="Remove the project and its 6 runs? Its folder stays."
      cancelLabel="Keep it"
      onCancel={close}
      actions={
        <Button variant="danger" onClick={close}>
          Remove project
        </Button>
      }
    >
      <Text>Takes the project and its runs out of the list. The folder stays where it is.</Text>
      <Button onClick={() => setOpen(true)}>Remove project…</Button>
    </Question>
  );
}
