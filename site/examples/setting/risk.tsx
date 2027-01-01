import { AlertIcon, Setting, SettingGroup } from '@nodaic/ui';
import { useState, type ReactElement } from 'react';

export default function Risks(): ReactElement {
  const [merge, setMerge] = useState(true);
  const [run, setRun] = useState(false);
  return (
    <SettingGroup
      risk
      icon={<AlertIcon />}
      title="High risk"
      detail="Here a program acts without your word."
      aside={`${String(Number(merge) + Number(run))} of 2 on`}
    >
      <Setting
        risk={merge}
        title="Merge alone"
        help="Merges a change as soon as its checks pass."
        checked={merge}
        onCheckedChange={setMerge}
      />
      <Setting
        risk={run}
        title="Run each command"
        help="Starts a command without a question."
        checked={run}
        onCheckedChange={setRun}
      />
    </SettingGroup>
  );
}
