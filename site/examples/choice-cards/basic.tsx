import { ChoiceCards } from '@nodaic/ui';
import type { ReactElement } from 'react';

export default function Plans(): ReactElement {
  return (
    <ChoiceCards
      label="Plan"
      defaultValue="team"
      options={[
        { value: 'free', label: 'Free', detail: 'One project and 200 minutes each month.' },
        { value: 'team', label: 'Team', detail: 'Ten projects and shared logs.' },
        { value: 'business', label: 'Business', detail: 'Single sign-on and audit logs.' },
      ]}
    />
  );
}
