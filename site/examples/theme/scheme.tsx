import { Field, Stack, Text, TextInput, Theme } from '@nodaic/ui';
import type { ReactElement } from 'react';

export default function DarkPart(): ReactElement {
  return (
    <Theme look="paper" scheme="dark">
      <Stack padding="l" align="start">
        <Text strong>Dark in each scheme</Text>
        <Field label="Search the log">
          <TextInput />
        </Field>
      </Stack>
    </Theme>
  );
}
