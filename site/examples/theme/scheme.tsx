import { Field, Text, TextInput, Theme } from '@nodaic/ui';
import type { ReactElement } from 'react';
import './theme.css';

export default function DarkPart(): ReactElement {
  return (
    <Theme look="paper" scheme="dark" className="example-theme">
      <Text strong>Dark in each scheme</Text>
      <Field label="Search the log">
        <TextInput />
      </Field>
    </Theme>
  );
}
