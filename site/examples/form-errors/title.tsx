import { Button, Field, FormErrors, Stack, TextInput } from '@nodaic/ui';
import { useId, useState, type ReactElement } from 'react';

export default function Payment(): ReactElement {
  const id = useId();
  const [failed, setFailed] = useState(false);
  const message = 'Check the card number.';
  return (
    <Stack align="stretch">
      <FormErrors title="The payment did not go through" errors={failed ? [{ id, message }] : []} />
      <Field label="Card number" error={failed ? message : undefined}>
        <TextInput id={id} inputMode="numeric" defaultValue="4000 0000 0000" />
      </Field>
      <div>
        <Button onClick={() => setFailed(true)}>Pay</Button>
      </div>
    </Stack>
  );
}
