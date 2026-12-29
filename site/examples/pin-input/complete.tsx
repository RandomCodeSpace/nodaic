import { Field, PinInput, Text } from '@nodaic/ui';
import { useState, type ReactElement } from 'react';

export default function CheckedCode(): ReactElement {
  const [result, setResult] = useState('Try 246810.');
  return (
    <>
      <Field label="Code from your app">
        <PinInput onComplete={(code) => setResult(code === '246810' ? 'Correct.' : 'Not correct.')} />
      </Field>
      <Text>{result}</Text>
    </>
  );
}
