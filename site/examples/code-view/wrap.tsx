import { CodeView, Stack, Switch } from '@nodaic/ui';
import { useState, type ReactElement } from 'react';

const code = [
  '# Notes',
  '',
  'A long line of a text file is easier to read if it breaks, because nobody must scroll to the side to see its end.',
  '',
  '- The numbers count the lines of the file, and not the rows on the screen.',
];

export default function Wrap(): ReactElement {
  const [wrap, setWrap] = useState(true);
  return (
    <Stack>
      <Switch checked={wrap} onCheckedChange={setWrap}>
        Break long lines
      </Switch>
      <CodeView label="notes.md" code={code} wrap={wrap} />
    </Stack>
  );
}
