import { Combobox, Field } from '@nodaic/ui';
import { useEffect, useState, type ReactElement } from 'react';

const people = ['Amara Diallo', 'Ben Carter', 'Chen Wei', 'Dana Kovac', 'Eli Haddad'];

export default function Owner(): ReactElement {
  const [text, setText] = useState('');
  const [found, setFound] = useState(people);
  const [loading, setLoading] = useState(false);
  // The timer is in the place of a server.
  useEffect(() => {
    const timer = setTimeout(() => {
      setFound(people.filter((name) => name.toLowerCase().includes(text.toLowerCase())));
      setLoading(false);
    }, 600);
    return () => clearTimeout(timer);
  }, [text]);
  return (
    <Field label="Owner">
      <Combobox
        options={found.map((name) => ({ value: name, label: name }))}
        onSearch={(next) => {
          setText(next);
          setLoading(true);
        }}
        loading={loading}
      />
    </Field>
  );
}
