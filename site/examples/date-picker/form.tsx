import { DatePicker } from '@nodaic/dates';
import { Button, Field, Stack, Text } from '@nodaic/ui';
import { useState, type ReactElement } from 'react';

export default function Freeze(): ReactElement {
  const [sent, setSent] = useState('');
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        const day = new FormData(event.currentTarget).get('freeze');
        setSent(typeof day === 'string' ? day : '');
      }}
    >
      <Stack align="start">
        <Field label="Start of the code freeze">
          <DatePicker name="freeze" required />
        </Field>
        <Button type="submit">Save</Button>
        <Text aria-live="polite">{sent ? `Saved ${sent}` : 'Not saved'}</Text>
      </Stack>
    </form>
  );
}
