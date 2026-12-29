import { Field, TagsInput, Text } from '@nodaic/ui';
import { useState, type ReactElement } from 'react';

export default function Recipients(): ReactElement {
  const [list, setList] = useState<readonly string[]>(['finance@example.org']);
  return (
    <>
      <Field label="Send the report to">
        <TagsInput value={list} onValueChange={setList} />
      </Field>
      <Text>Number of addresses: {list.length}</Text>
    </>
  );
}
