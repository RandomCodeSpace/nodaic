import { Button, Separator, Stack } from '@nodaic/ui';
import type { ReactElement } from 'react';

export default function SignIn(): ReactElement {
  return (
    <Stack>
      <Button>Continue with your company account</Button>
      <Separator>or</Separator>
      <Button>Get a code by email</Button>
    </Stack>
  );
}
