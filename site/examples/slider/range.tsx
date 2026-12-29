import { Field, RangeSlider } from '@nodaic/ui';
import type { ReactElement } from 'react';

export default function Price(): ReactElement {
  return (
    <Field label="Price per month">
      <RangeSlider
        max={500}
        step={10}
        defaultValue={[50, 200]}
        showValue
        valueText={(value) => `${value} EUR`}
        lowLabel="Lowest price"
        highLabel="Highest price"
      />
    </Field>
  );
}
