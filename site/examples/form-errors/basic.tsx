import { Button, Field, FormErrors, Stack, TextInput, type FormError } from '@nodaic/ui';
import { useId, useState, type ReactElement } from 'react';

export default function Invite(): ReactElement {
  const nameId = useId();
  const emailId = useId();
  const [errors, setErrors] = useState<readonly FormError[]>([]);
  const message = (id: string) => errors.find((error) => error.id === id)?.message;
  return (
    <form
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        const data = new FormData(event.currentTarget);
        const next: FormError[] = [];
        if (!data.get('name')) next.push({ id: nameId, message: 'Type the name of the person.' });
        if (!data.get('email')) next.push({ id: emailId, message: 'Type an email address.' });
        setErrors(next);
      }}
    >
      <Stack align="stretch">
        <FormErrors errors={errors} />
        <Field label="Name" error={message(nameId)}>
          <TextInput id={nameId} name="name" />
        </Field>
        <Field label="Email" error={message(emailId)}>
          <TextInput id={emailId} name="email" type="email" />
        </Field>
        <div>
          <Button type="submit" variant="primary">
            Invite
          </Button>
        </div>
      </Stack>
    </form>
  );
}
