import { Setting, SettingGroup, type Answer } from '@nodaic/ui';
import { useRef, useState, type ReactElement } from 'react';

// In an application, this asks the server.
const save = (on: boolean): Promise<boolean> =>
  new Promise((resolve) => {
    setTimeout(() => resolve(on), 800);
  });

export default function Saves(): ReactElement {
  const [on, setOn] = useState(false);
  const [answer, setAnswer] = useState<Answer | null>(null);
  const last = useRef(0);

  const change = async (next: boolean): Promise<void> => {
    last.current += 1;
    const mine = last.current;
    setOn(next);
    setAnswer({ kind: 'saving' });
    await save(next);
    // A newer press is on its way, and only its result counts.
    if (mine !== last.current) return;
    setAnswer({ kind: 'saved', onUndo: () => void change(!next) });
  };

  return (
    <SettingGroup>
      <Setting
        title="Backups"
        help="Copies your files each night."
        checked={on}
        onCheckedChange={(next) => void change(next)}
        answer={answer}
      />
    </SettingGroup>
  );
}
