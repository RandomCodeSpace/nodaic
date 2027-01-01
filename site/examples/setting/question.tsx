import { Button, Setting, SettingGroup } from '@nodaic/ui';
import { useState, type ReactElement } from 'react';

export default function SignOut(): ReactElement {
  const [asks, setAsks] = useState(false);
  const close = (): void => setAsks(false);
  return (
    <SettingGroup title="Account">
      <Setting
        title="Sign out"
        help="Runs stop until somebody signs in."
        question={
          asks
            ? {
                title: '3 runs still work. They stop now.',
                actions: (
                  <Button size="small" variant="primary" tone="danger" onClick={close}>
                    Stop them and sign out
                  </Button>
                ),
                onCancel: close,
              }
            : null
        }
      >
        <Button size="small" onClick={() => setAsks(true)}>
          Sign out…
        </Button>
      </Setting>
    </SettingGroup>
  );
}
