// The parts for the work of an agent, in one page. The tests make pictures of it.
import {
  Button,
  CodeBlock,
  DiffCount,
  Duration,
  EditIcon,
  EyeIcon,
  FileIcon,
  IconButton,
  MoreIcon,
  SearchIcon,
  SystemIcon,
} from '@nodaic/ui';
import type { ReactElement } from 'react';
import { EarlierSteps, Message, Notice, Step, StepList, StepPause, TurnLine } from '../src/index.ts';

const more = (
  <IconButton label="Actions for the step" size="tiny">
    <MoreIcon />
  </IconButton>
);

/** The line of a turn in each state. */
export function Turns(): ReactElement {
  const facts = { files: 2, added: 52, removed: 3 };
  return (
    <div className="nd-message">
      <TurnLine state="running" doing="Runs the tests" time={<Duration value={72_000} />} detail="…" />
      <TurnLine
        state="running"
        doing="Compares the invoices of January with the invoices of February and March"
        time={<Duration value={1_680_000} />}
        changes={facts}
        detail="…"
      />
      <TurnLine time={<Duration value={1_680_000} short />} changes={facts} detail="…" />
      <TurnLine
        time={<Duration value={1_680_000} short />}
        changes={facts}
        detail="…"
        actions={
          <>
            <Button size="tiny">Undo</Button>
            {more}
          </>
        }
      >
        118 checks passed, and 2 checks did not run because the server was away
      </TurnLine>
      <TurnLine state="stopped" time="4s" detail="…" />
      <TurnLine
        state="failed"
        time="41s"
        changes={{ files: 1, added: 4 }}
        defaultOpen
        detail={
          <StepList>
            <Step
              icon={<SystemIcon />}
              title="Ran the tests"
              state="failed"
              result="2 failed"
              tone="danger"
              detail="…"
            />
          </StepList>
        }
      />
      <TurnLine time="0.8s" />
    </div>
  );
}

export function Work(): ReactElement {
  return (
    <Message from="assistant" author="Assistant">
      <Step
        icon={<EyeIcon />}
        title="Thought about the totals"
        time={<Duration value={12_000} />}
        detail={<p>The sum of March is wrong. It counts the credit notes two times.</p>}
      />
      <StepList clocks label="Work">
        <EarlierSteps count={12} onShow={() => undefined} />
        <Step
          clock="09:14"
          icon={<SearchIcon />}
          title="Searched for the total"
          result="3 matches"
          time={<Duration value={400} />}
          detail="invoice.ts, report.ts, total.ts"
          actions={more}
        />
        <Step
          clock="09:14"
          icon={<FileIcon />}
          title="Read 3 files"
          time={<Duration value={2100} />}
          defaultOpen
          steps={
            <>
              <Step
                icon={<FileIcon />}
                title="Read"
                file="src/reports/invoice.ts"
                result="412 lines"
                time="0.6s"
                detail="…"
              />
              <Step
                icon={<FileIcon />}
                title="Read"
                file="src/reports/total.ts"
                result="96 lines"
                time="0.4s"
                detail="…"
              />
              <Step
                icon={<FileIcon />}
                title="Read"
                file="src/reports/very-long-folder/monthly-credit-note-report.test.tsx"
                result="1,204 lines"
                time="1.1s"
                detail="…"
              />
            </>
          }
        />
        <Step
          clock="09:15"
          icon={<EditIcon />}
          title="Changed"
          file="src/reports/total.ts"
          result={<DiffCount added={12} removed={3} />}
          time={<Duration value={300} />}
          detail="…"
          actions={more}
        />
        <StepPause>2h without work</StepPause>
        <Step
          clock="11:20"
          icon={<SystemIcon />}
          title="Ran the tests"
          state="failed"
          result="2 failed"
          tone="danger"
          time={<Duration value={72_000} />}
          defaultOpen
          detail={<CodeBlock title="Output" code={'pnpm test\n\n118 tests, 116 passed, 2 failed'} />}
        />
        <Step
          clock="11:22"
          icon={<SystemIcon />}
          title="Asked the server for the rates"
          state="lost"
          detail="…"
        />
        <Step clock="11:22" icon={<EditIcon />} title="Changed a file" state="failed" detail="…" />
        <Step
          clock="11:24"
          icon={<SystemIcon />}
          title="Runs the tests again"
          state="running"
          time={<Duration value={9000} />}
          detail="…"
        />
        <Step icon={<EditIcon />} title="Write the report" state="waiting" />
      </StepList>
      <Notice icon={<SystemIcon />} time="11:25" detail="The assistant kept the last 40 messages.">
        The conversation was long, so the assistant made it shorter.
      </Notice>
      <Notice tone="attention" actions={<Button size="tiny">Try again</Button>}>
        The connection was away for 2 minutes.
      </Notice>
      <Step
        title="Which months do you need?"
        stateLabel="Answered"
        result="January to March"
        detail={<p>All months · January to March · Only March</p>}
      />
      <StepList label="Without icons">
        <Step title="Read the log" time="1.2s" detail="…" />
        <Step title="Compare the runs" state="running" time="4s" />
        <Step title="Write the answer" state="waiting" />
      </StepList>
      <p>The report counted the credit notes two times. The totals are correct now.</p>
    </Message>
  );
}
