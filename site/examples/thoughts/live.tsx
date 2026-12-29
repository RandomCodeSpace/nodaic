import { Thoughts, type ThoughtState } from '@nodaic/chat';
import { Button, Stack } from '@nodaic/ui';
import { useState, type ReactElement } from 'react';

const titles = ['Read the file', 'Change the setting', 'Run the tests'];

export default function Work(): ReactElement {
  const [done, setDone] = useState(1);
  const state = (index: number): ThoughtState =>
    index < done ? 'done' : index === done ? 'running' : 'waiting';
  return (
    <Stack align="start">
      <Thoughts
        label="Change of the setting"
        steps={titles.map((title, index) => ({ id: title, title, state: state(index) }))}
      />
      <Button onClick={() => setDone(done === titles.length ? 0 : done + 1)}>Next step</Button>
    </Stack>
  );
}
