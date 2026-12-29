import { Checkbox, Fieldset } from '@nodaic/ui';
import { useState, type ReactElement } from 'react';

const invoices = ['INV-2041', 'INV-2042', 'INV-2043'];

export default function Invoices(): ReactElement {
  const [chosen, setChosen] = useState(['INV-2041']);
  const all = chosen.length === invoices.length;
  return (
    <Fieldset legend="Invoices to send">
      <Checkbox
        checked={all}
        mixed={!all && chosen.length > 0}
        onCheckedChange={(checked) => setChosen(checked ? invoices : [])}
      >
        All invoices
      </Checkbox>
      {invoices.map((id) => (
        <Checkbox
          key={id}
          checked={chosen.includes(id)}
          onCheckedChange={(checked) =>
            setChosen(checked ? [...chosen, id] : chosen.filter((other) => other !== id))
          }
        >
          {id}
        </Checkbox>
      ))}
    </Fieldset>
  );
}
