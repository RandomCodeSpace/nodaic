import { RadioGroup, Text } from '@nodaic/ui';
import { useState, type ReactElement } from 'react';

const prices = { team: 29, business: 79 };

export default function Plan(): ReactElement {
  const [plan, setPlan] = useState<keyof typeof prices>('team');
  return (
    <>
      <RadioGroup
        label="Plan"
        value={plan}
        onValueChange={setPlan}
        options={[
          { value: 'team', label: 'Team' },
          { value: 'business', label: 'Business' },
        ]}
      />
      <Text>{prices[plan]} EUR per month</Text>
    </>
  );
}
