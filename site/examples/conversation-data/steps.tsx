import { Composer, type ComposerLive } from '@nodaic/chat';
import { ConversationSteps, type InnerEntry } from '@nodaic/chat/next';
import { EditIcon, FileIcon, SystemIcon } from '@nodaic/ui';
import { useEffect, useMemo, useState, type ReactElement } from 'react';

const second = 1000;

function Steps({ start }: { start: number }): ReactElement {
  const [now, setNow] = useState(start + 60 * second);
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), second);
    return () => clearInterval(timer);
  }, []);
  const steps: InnerEntry[] = [
    {
      kind: 'step',
      id: 'read',
      icon: <FileIcon />,
      action: 'Read',
      subject: 'theme/colors.css',
      file: true,
      took: 5 * second,
      bar: { at: 0, took: 5 * second },
    },
    {
      kind: 'step',
      id: 'change',
      icon: <EditIcon />,
      action: 'Changed',
      subject: 'theme/dark.css',
      file: true,
      added: 12,
      removed: 3,
      took: 3 * second,
      bar: { at: 12 * second, took: 3 * second, tone: 'success' },
    },
    {
      kind: 'step',
      id: 'run',
      icon: <SystemIcon />,
      action: 'Runs',
      subject: 'pnpm contrast',
      code: true,
      state: 'running',
      since: start + 42 * second,
      below: '12 of 40 colors',
      bar: { at: 42 * second },
    },
  ];
  return (
    <ConversationSteps
      steps={steps}
      scale={{ length: now - start }}
      head={{ text: '3 steps', from: '14:01', to: 'now' }}
    />
  );
}

export default function StepsAbove(): ReactElement {
  const [start] = useState(() => Date.now() - 60 * second);
  const live = useMemo<ComposerLive>(
    () => ({
      state: 'Running',
      text: 'Check the contrast of the colors',
      since: start + 42 * second,
      detail: <Steps start={start} />,
      defaultOpen: true,
      detailLabel: 'Steps of the turn',
    }),
    [start],
  );
  return <Composer label="Message" placeholder="Guide this turn" live={live} onSend={() => undefined} />;
}
