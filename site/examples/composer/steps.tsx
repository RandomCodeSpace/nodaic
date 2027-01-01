import { Composer, Step, StepList, type ComposerLive } from '@nodaic/chat';
import { Duration, EditIcon, FileIcon, SystemIcon } from '@nodaic/ui';
import { useEffect, useMemo, useState, type ReactElement } from 'react';

function Steps({ start }: { start: number }): ReactElement {
  const [now, setNow] = useState(start + 60_000);
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  const steps = useMemo(
    () => [
      <Step key="read" icon={<FileIcon />} subject="Read" title="2 files" at={0} took={5000} time="5s" />,
      <Step
        key="change"
        icon={<EditIcon />}
        subject="Changed"
        title="the colors of the text"
        at={12_000}
        took={3000}
        barTone="success"
        time="3s"
      />,
      <Step
        key="run"
        icon={<SystemIcon />}
        subject="Runs"
        title="the check of the contrast"
        state="running"
        at={42_000}
        time={<Duration since={start + 42_000} short />}
        detail={<p>12 of 40 colors</p>}
      />,
    ],
    [start],
  );
  return (
    <StepList
      label="Steps"
      scale={{ length: now - start }}
      head={{ text: '3 steps', from: '14:01', to: 'now', total: <Duration since={start} short /> }}
    >
      {steps}
    </StepList>
  );
}

export default function StepsAbove(): ReactElement {
  const [start] = useState(() => Date.now() - 60_000);
  const live = useMemo<ComposerLive>(
    () => ({
      state: 'Running',
      text: 'Check the contrast of the colors',
      since: start + 42_000,
      detail: <Steps start={start} />,
      defaultOpen: true,
      detailLabel: 'Steps of the turn',
    }),
    [start],
  );
  return <Composer label="Message" placeholder="Guide this turn" live={live} onSend={() => undefined} />;
}
