import { Actions, Button, Field, Group, Select, Switch, TextInput } from '@nodaic/ui';
import { useState, type ReactElement } from 'react';

export default function InviteForm(): ReactElement {
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        setSent(true);
      }}
      onReset={() => {
        setEmail('');
        setSent(false);
      }}
    >
      <Group title="Invite a person" size="large">
        <Field
          label="Email"
          hint={sent ? `The invitation to ${email} is on its way.` : 'We send one message.'}
        >
          <TextInput
            type="email"
            required
            autoComplete="email"
            value={email}
            onChange={(event) => {
              setEmail(event.target.value);
              setSent(false);
            }}
          />
        </Field>
        <Field label="Role">
          <Select
            name="role"
            defaultValue="write"
            options={[
              { value: 'read', label: 'Can read' },
              { value: 'write', label: 'Can write' },
              'line',
              { value: 'owner', label: 'Owner' },
            ]}
          />
        </Field>
        <Switch name="news" defaultChecked>
          Send a weekly summary
        </Switch>
        <Actions>
          <Button type="submit" variant="primary">
            Invite
          </Button>
          <Button type="reset">Clear</Button>
        </Actions>
      </Group>
    </form>
  );
}
