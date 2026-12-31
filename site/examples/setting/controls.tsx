import { Segmented, Select, Setting, SettingGroup } from '@nodaic/ui';
import type { ReactElement } from 'react';

export default function Controls(): ReactElement {
  return (
    <SettingGroup title="New runs">
      <Setting title="Start in" help="A new folder has the newest state.">
        <Segmented
          defaultValue="new"
          options={[
            { value: 'new', label: 'New folder' },
            { value: 'same', label: 'Same folder' },
          ]}
        />
      </Setting>
      <Setting title="Keep them for" help="Then a run and its files go away.">
        <Select
          defaultValue="30"
          options={[
            { value: '7', label: '7 days' },
            { value: '30', label: '30 days' },
          ]}
        />
      </Setting>
    </SettingGroup>
  );
}
