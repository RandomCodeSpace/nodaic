import { ArchiveIcon, BellIcon, Setting, SettingGroup, TerminalIcon, type Answer } from '@nodaic/ui';
import { useState, type ReactElement } from 'react';

export default function Features(): ReactElement {
  const [on, setOn] = useState(false);
  const [answer, setAnswer] = useState<Answer | null>(null);
  const change = (next: boolean): void => {
    setOn(next);
    setAnswer({
      kind: 'saved',
      onUndo: () => {
        setOn(!next);
        setAnswer(null);
      },
    });
  };
  return (
    <SettingGroup title="Features" detail="A feature that is off shows no settings.">
      <Setting
        icon={<ArchiveIcon />}
        title="Backups"
        help="Copies your files each night."
        more="It keeps the last 7 copies. A copy starts at 2:00, or when the computer starts again."
        checked={on}
        onCheckedChange={change}
        answer={answer}
      />
      <Setting icon={<BellIcon />} title="Alerts" help="Says when a run stops." defaultChecked />
      <Setting icon={<TerminalIcon />} title="Commands" help="A run can start a command of its own." />
    </SettingGroup>
  );
}
