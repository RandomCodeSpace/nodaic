// An application with `exactOptionalPropertyTypes` gives `undefined` where a value depends on a condition.
import { Step, TurnLine } from '@nodaic/chat';
import { Button, Row, Tag, TextInput } from '@nodaic/ui';
import type { ReactElement } from 'react';

interface Given {
  text?: string | undefined;
  tone?: 'danger' | undefined;
  open: boolean;
  change: (open: boolean) => void;
}

export function Conditions({ text, tone, open, change }: Given): ReactElement {
  const detail = text === undefined ? undefined : () => text;
  return (
    <>
      <Button variant="quiet" tone={tone} size={open ? 'small' : undefined} title={text}>
        Save
      </Button>
      <Tag tone={tone}>New</Tag>
      <TextInput aria-label="Name" onChange={open ? () => change(false) : undefined} />
      <Row detail={text} end={text} onClick={open ? () => change(false) : undefined}>
        Row
      </Row>
      <Step title="Read" result={text} tone={tone} detail={detail} open={open} onOpenChange={change} />
      <TurnLine detail={detail} open={open} onOpenChange={change} time={text} />
    </>
  );
}
