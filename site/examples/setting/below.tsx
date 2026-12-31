import { ArchiveIcon, BellIcon, Setting, SettingGroup } from '@nodaic/ui';
import { useState, type ReactElement } from 'react';

export default function Below(): ReactElement {
  const [on, setOn] = useState(true);
  return (
    <SettingGroup title="Features">
      <Setting
        icon={<ArchiveIcon />}
        title="Backups"
        help="Copies your files each night."
        checked={on}
        onCheckedChange={setOn}
      />
      <SettingGroup aria-label="Backups">
        <Setting title="Large files too" help="A copy then needs more time." disabled={!on} />
      </SettingGroup>
      <Setting icon={<BellIcon />} title="Alerts" help="Says when a run stops." defaultChecked />
    </SettingGroup>
  );
}
