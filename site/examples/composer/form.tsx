import { Composer, type ComposerLive } from '@nodaic/chat';
import { Button, Field, PasswordInput, Text } from '@nodaic/ui';
import { useState, type ReactElement } from 'react';

const live: ComposerLive = {
  state: 'The assistant asks',
  text: 'A token for the release',
  time: '1m',
  tone: 'attention',
};

export default function Secret(): ReactElement {
  const [token, setToken] = useState('');
  const [answer, setAnswer] = useState('');
  return (
    <>
      <Composer
        live={live}
        ask={{
          id: 'token',
          question: (
            <Field label="Token">
              <PasswordInput value={token} onChange={(event) => setToken(event.currentTarget.value)} />
            </Field>
          ),
          field: false,
          note: 'The assistant does not see it',
          no: <Button onClick={() => setAnswer('No token.')}>Decline</Button>,
          yes: (
            <Button type="submit" variant="primary" disabled={token === ''}>
              Run with the token
            </Button>
          ),
        }}
        onSend={() => setAnswer('The release starts.')}
      />
      <Text tone="neutral">{answer}</Text>
    </>
  );
}
