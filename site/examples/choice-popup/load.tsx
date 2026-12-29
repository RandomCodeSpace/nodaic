import { ChoicePopup, Field, TextInput } from '@nodaic/ui';
import { useEffect, useRef, useState, type ReactElement } from 'react';

const branches = ['main', 'feature/search', 'feature/upload', 'fix/login', 'release/2.4'];

export default function Branch(): ReactElement {
  const field = useRef<HTMLInputElement>(null);
  const [text, setText] = useState('');
  const [open, setOpen] = useState(false);
  const [found, setFound] = useState<readonly string[]>([]);
  const [loading, setLoading] = useState(false);
  // The timer is in the place of a server.
  useEffect(() => {
    const timer = setTimeout(() => {
      setFound(branches.filter((name) => name.includes(text)));
      setLoading(false);
    }, 800);
    return () => clearTimeout(timer);
  }, [text]);
  return (
    <>
      <Field label="Branch">
        <TextInput
          ref={field}
          value={text}
          autoComplete="off"
          onChange={(event) => {
            setText(event.target.value);
            setLoading(true);
            setOpen(true);
          }}
        />
      </Field>
      <ChoicePopup
        field={field}
        open={open}
        onClose={() => setOpen(false)}
        label="Branches"
        title="Branches"
        loading={loading}
        options={found.map((name) => ({ value: name, label: name }))}
        onTake={(name) => {
          setText(name);
          setOpen(false);
        }}
      />
    </>
  );
}
