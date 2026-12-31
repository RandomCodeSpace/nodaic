import { Setting, SettingGroup } from '@nodaic/ui';
import type { ReactElement } from 'react';

const again = (): void => undefined;

export default function States(): ReactElement {
  return (
    <SettingGroup title="After a change">
      <Setting
        title="Backups"
        help="Copies your files each night."
        answer={{ kind: 'saving' }}
        defaultChecked
      />
      <Setting
        title="Alerts"
        help="Says when a run stops."
        answer={{ kind: 'saved', onUndo: again }}
        defaultChecked
      />
      <Setting
        title="Commands"
        help="A run can start a command of its own."
        answer={{
          kind: 'refused',
          text: 'Not saved. The server did not answer, so it is still off.',
          onRetry: again,
        }}
      />
      <Setting
        title="Sharing"
        help="Other people can open your runs."
        answer={{ kind: 'locked', text: 'Your organization turned this off.' }}
      />
    </SettingGroup>
  );
}
