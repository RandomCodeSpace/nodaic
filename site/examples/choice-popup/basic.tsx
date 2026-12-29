import { ChoicePopup, Field, TextArea } from '@nodaic/ui';
import { useRef, useState, type ReactElement } from 'react';

const files = [
  { value: 'main.go', label: 'main.go', detail: 'cmd/server' },
  { value: 'routes.go', label: 'routes.go', detail: 'internal/web' },
  { value: 'schema.sql', label: 'schema.sql', detail: 'internal/store' },
  { value: 'video.mp4', label: 'video.mp4', disabled: true, reason: 'This file is too large.' },
] as const;

export default function Message(): ReactElement {
  const area = useRef<HTMLTextAreaElement>(null);
  const [text, setText] = useState('');
  // The word after the last @. After Escape, the list stays closed until the word changes.
  const word = /@(\S*)$/.exec(text)?.[1];
  const [closed, setClosed] = useState<string>();
  return (
    <>
      <Field label="Message" hint="Type @ to name a file.">
        <TextArea
          ref={area}
          value={text}
          onChange={(event) => {
            setText(event.target.value);
            setClosed(undefined);
          }}
        />
      </Field>
      <ChoicePopup
        field={area}
        open={word !== undefined && word !== closed}
        onClose={() => setClosed(word)}
        label="Files"
        title="Files"
        options={files.filter((file) => file.label.includes(word ?? ''))}
        empty="No file has this name."
        hints={[
          { keys: 'Tab', label: 'Insert' },
          { keys: 'Esc', label: 'Close' },
        ]}
        onTake={(file) => setText(text.replace(/@\S*$/, () => `${file} `))}
      />
    </>
  );
}
