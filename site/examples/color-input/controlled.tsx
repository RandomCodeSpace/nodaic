import { ColorInput, Field, Text } from '@nodaic/ui';
import { useState, type ReactElement } from 'react';

export default function Preview(): ReactElement {
  const [color, setColor] = useState('#a5421b');
  return (
    <>
      <Field label="Accent color">
        <ColorInput value={color} onValueChange={setColor} />
      </Field>
      <Text>{color ? `Selected: ${color}` : 'No color is selected.'}</Text>
    </>
  );
}
