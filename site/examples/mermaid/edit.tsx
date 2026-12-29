import { Mermaid, type MermaidFault } from '@nodaic/graph/mermaid';
import { Field, TextArea } from '@nodaic/ui';
import { useState } from 'react';

const start = `sequenceDiagram
  actor U as User
  participant S as Server
  U->>S: Start run 1482
  S-->>U: Run started
  Note over U,S: Two seconds`;

export default function Edit() {
  const [text, setText] = useState(start);
  const [fault, setFault] = useState<MermaidFault>();
  return (
    <>
      <Field label="Diagram" error={fault && `Line ${String(fault.line ?? 1)} is not correct.`}>
        <TextArea
          rows={7}
          value={text}
          onChange={(event) => {
            setFault(undefined);
            setText(event.currentTarget.value);
          }}
        />
      </Field>
      <Mermaid text={text} label="The diagram of your text" onFault={setFault} />
    </>
  );
}
