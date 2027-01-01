import { Setting, SettingGroup } from '@nodaic/ui';
import type { ReactElement } from 'react';

export default function Logs(): ReactElement {
  return (
    <SettingGroup title="Logs" info="A log has all lines that one run wrote.">
      <Setting
        title="Delete old logs"
        info="A log that is older than 30 days is deleted in the night. A log that a report needs stays."
        help="Last time today at 04:00"
        defaultChecked
      />
      <Setting title="Compress logs" info="A log then needs less room, and opens a little later." />
    </SettingGroup>
  );
}
