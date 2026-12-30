import { Button, Field, InputGroup, Stack, TextInput } from '@nodaic/ui';
import type { ReactElement } from 'react';

export default function Addresses(): ReactElement {
  return (
    <Stack>
      <Field label="Address of the site after https">
        <InputGroup dir="ltr" start="https://" end={<Button variant="quiet">Check</Button>}>
          <TextInput defaultValue="status.example.org" />
        </InputGroup>
      </Field>
      <Field label="Price per month in euros">
        <InputGroup end="EUR">
          <TextInput inputMode="decimal" defaultValue="49.00" />
        </InputGroup>
      </Field>
    </Stack>
  );
}
