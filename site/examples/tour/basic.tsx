import { Field, Stack, TextInput, Tour } from '@nodaic/ui';
import { useRef, type ReactElement } from 'react';

export default function Intro(): ReactElement {
  const name = useRef<HTMLInputElement>(null);
  const url = useRef<HTMLInputElement>(null);
  return (
    <Stack align="stretch">
      <Field label="Project name">
        <TextInput ref={name} />
      </Field>
      <Field label="Repository address">
        <TextInput ref={url} type="url" />
      </Field>
      <div>
        <Tour
          label="Show me around"
          steps={[
            {
              target: () => name.current,
              title: 'Name',
              description: 'The field Project name sets the address of the project.',
            },
            {
              target: () => url.current,
              title: 'Repository',
              description: 'The field Repository address says where the code is.',
            },
          ]}
        />
      </div>
    </Stack>
  );
}
