// The compiler checks this file with `pnpm types`. Nothing runs here. Each rule has a correct and a wrong use.
/* oxlint-disable react/jsx-key -- the arrays only hold the examples */
import type { ReactElement, RefObject } from 'react';
import {
  Composer,
  Conversation,
  FileCard,
  ConversationList,
  ConversationPages,
  Message,
  MessageActions,
  MessageRail,
  Prompts,
  SelectionBar,
  SourceMark,
  Notice,
  Step,
  StepList,
  Suggestions,
  Thoughts,
  TurnLine,
  Welcome,
  type ConversationControl,
  type ConversationItem,
  type MessageState,
  type SuggestionTrigger,
} from '../src/index.ts';

const nothing = (): void => undefined;
const items = [
  { id: 'a', title: 'A' },
  { id: 'b', title: 'B', href: '/b' },
] as const;
const triggers = [
  { char: '/', label: 'Commands', options: [{ value: 'run', label: 'Run' }] },
  { char: '@', label: 'People', options: [{ value: 'ada', label: 'Ada' }] },
] as const;
declare const server: { items: ConversationItem[]; current: string; triggers: SuggestionTrigger[] };
declare const running: boolean;
declare const words: string;
declare const box: RefObject<HTMLElement | null>;
declare const control: RefObject<ConversationControl | null>;
declare const area: RefObject<HTMLTextAreaElement | null>;
declare const state: MessageState | undefined;

export const correct: ReactElement[] = [
  <Composer onSend={nothing} />,
  <Composer onSend={nothing} value="a" onValueChange={nothing} />,
  <Composer onSend={nothing} bar="Send" inline rows={4} />,
  // @ts-expect-error -- the own line has all buttons
  <Composer onSend={nothing} bar="Send" sendLabel="Answer" />,
  <Composer onSend={nothing} defaultValue="a" onFiles={nothing} accept="image/*" />,
  <Composer onSend={nothing} running={running} onStop={nothing} />,
  <Composer onSend={nothing} running onStop={nothing} sendWhileRunning sendLabel="Answer" busy />,
  <Composer
    onSend={(text) => text.length}
    sendOptions={[{ label: 'Later', onSend: (text) => text.length }]}
  />,
  <Composer onSend={nothing} canSend={running} reason="A file still loads." />,
  <Composer onSend={nothing} disabled reason="Read only" above="A quoted text" />,
  <Composer
    onSend={nothing}
    ask={{ id: 'a', question: 'Which one?' }}
    start="More"
    running
    onStop={nothing}
  />,
  <Composer
    onSend={nothing}
    canSend
    ask={{
      id: 'a',
      folds: true,
      question: 'May I?',
      field: false,
      note: 'In this session',
      no: 'No',
      wider: 'Always',
      yes: 'Yes',
    }}
    live={{ state: 'Permission', tone: 'attention', time: '3m' }}
  />,
  <Composer onSend={nothing} onFiles={nothing} filesOff="Only text" />,
  <Composer onSend={nothing} filesOff="Only text" />,
  <Composer field={false} bar="Archived" value="A draft" ask={{ id: 'a', question: 'May I?', yes: 'Yes' }} />,
  <Composer field={false} bar="Archived" defaultValue="A draft" />,
  <Composer onSend={nothing} ask={{ id: 'a', question: null, yes: 'Yes' }} />,
  <Composer
    onSend={nothing}
    ghostText={words}
    marks={(text) => [{ from: 0, to: text.length, tone: 'info' }]}
    textArea={{ id: 'a', readOnly: true, 'aria-describedby': 'b', onKeyDown: nothing, ref: area }}
    tools={[{ id: 'a', button: 'A', item: 'A' }]}
  />,
  <ConversationList items={items} current="a" onSelect={(id) => id === 'b'} />,
  <ConversationList
    items={items}
    onSelect={nothing}
    actions={[{ value: 'delete', label: 'Delete' }]}
    onAction={(action, id) => action === 'delete' && id === 'a'}
  />,
  // Each item has an address, so nobody needs to open it.
  <ConversationList items={[{ id: 'a', title: 'A', href: '/a' }]} />,
  <ConversationList {...server} onSelect={(id) => id.length} />,
  <Message from="assistant" state={state} onRetry={nothing} />,
  <Message from="user" state="sending" actions="A" actionsPlace="over" cut />,
  <Message from="other" author="A service" time="10:05" lines={2} />,
  <Conversation control={control} scrollRef={box} dock="A" newMessages={3} toEndButton={running} />,
  <SelectionBar within={box} copy actions={[{ label: 'Quote', onSelect: ({ text }) => text.length }]} />,
  <Conversation rail={<MessageRail messages={[{ id: 'a', text: 'Why?', time: '14:20' }]} />} />,
  <Conversation width="full" size="large" over={running ? <p>Files</p> : null} />,
  <ConversationPages
    read={async ({ at, before, after, around, limit, signal }) =>
      at === 'start' || around || signal.aborted
        ? null
        : { items: [{ id: before ?? after ?? 'a', key: 'k', text: 'A' }], older: limit > 1, newer: false }
    }
    live={[{ id: 'b', key: 'a', text: 'B' }]}
    memory="a"
    sizeOf={({ text }) => text.length}
    width="full"
    onAtEndChange={(atEnd) => !atEnd}
  >
    {(all, { newer }) => (newer ? null : all.map(({ id, text }) => <p key={id}>{text.toUpperCase()}</p>))}
  </ConversationPages>,
  <Conversation
    place="own"
    width="full"
    atEnd={running}
    onToEnd={nothing}
    listRef={box}
    onScroll={nothing}
    dock="A"
  />,
  <ConversationPages
    read={async ({ limit, signal }) =>
      signal.aborted ? null : { items: [{ id: 'a', size: limit }], older: true, newer: false }
    }
    live={[]}
    memory="a"
    sizeOf={({ size }) => size}
    width="full"
  >
    {(rows, { newer }) => (newer ? null : rows.map(({ id }) => <p key={id} id={id} />))}
  </ConversationPages>,
  // @ts-expect-error -- without `read`, the list has nothing
  <ConversationPages>{() => null}</ConversationPages>,
  // @ts-expect-error -- the answer says if there is more
  <ConversationPages read={async () => ({ items: [{ id: 'a' }] })}>{() => null}</ConversationPages>,
  <MessageRail messages={[]} present="a" onGo={async (id, { signal }) => id === 'a' && !signal.aborted} />,
  <MessageRail messages={[]} view={box} list={box} atEnd onGo={nothing} />,
  <MessageRail messages={[]} preview={(id) => ({ text: id, reply: 'Because.' })} />,
  <MessageRail messages={[]} preview={() => undefined} />,
  <MessageActions value="good" onValueChange={nothing} />,
  <MessageActions defaultValue={null} copy="a" />,
  <Prompts title="Ideas" options={[{ value: 'a', label: 'A' }]} onSelect={(value) => value === 'a'} />,
  <Prompts aria-label="Ideas" options={[]} onSelect={nothing} />,
  <Step title="Read" />,
  <Step title={words} state="lost" result="3 lines" tone="success" />,
  <Step title="Read" detail={() => 'Text'} defaultOpen />,
  <Step title="Read 2 files" steps={<Step title="Read" />} open={running} onOpenChange={nothing} />,
  <Notice tone="attention">The connection was away.</Notice>,
  <Notice detail="More" open onOpenChange={nothing}>
    {words}
  </Notice>,
  <TurnLine state="running" doing="Runs the tests" time="4s" detail="Text" />,
  <TurnLine changes={{ files: 2, added: 52 }} />,
  <TurnLine changes={{ files: 2, added: 52, onOpen: nothing }} detail="Text" />,
  <Step subject="Ada" title="asks" result="March" strongResult />,
  <StepList joined clocks="long" />,
  <StepList scale={{ length: 1000 }} head={{ text: '2 steps', from: '14:01', to: 'now', total: '1s' }}>
    <Step title="Read" at={0} took={200} barTone="success" />
    <Step title="Run" at={200} state="running" />
  </StepList>,
  <Composer onSend={nothing} live={{ state: 'Working', onOpen: nothing }} />,
  <Composer onSend={nothing} live={{ state: 'Working', onOpen: nothing, open: true }} />,
  <Composer onSend={nothing} live={{ state: 'Working', detail: 'Steps', defaultOpen: true }} />,
  <Composer
    onSend={nothing}
    live={{ state: 'Working', detail: 'Steps', open: true, onOpenChange: nothing }}
  />,
  <Composer onSend={nothing} size="large" />,
  <FileCard name="a.txt" variant="compact" />,
  // The application shows the details in a drawer.
  <TurnLine detailPlace="elsewhere" open={running} onOpenChange={nothing} />,
  <TurnLine state="waiting" stateLabel="Waits for a permission" tone="attention" />,
  <TurnLine detail={running ? 'Text' : undefined} open={running} onOpenChange={nothing} />,
  <Step title="Read" detail={running && 'Text'} />,
  // The value belongs to its character.
  <Suggestions
    triggers={triggers}
    onSelect={(value, char) => (char === '/' ? value === 'run' : value === 'ada')}
  />,
  <Suggestions triggers={server.triggers} onSelect={(value, char) => value + char} />,
];

export const wrong: ReactElement[] = [
  // @ts-expect-error -- without it, the text of the user goes nowhere
  <Composer />,
  // @ts-expect-error -- the application or the composer has the draft, not both
  <Composer onSend={nothing} value="a" defaultValue="b" />,
  // @ts-expect-error -- a stop button must stop something
  <Composer onSend={nothing} running />,
  // @ts-expect-error -- there is no button for files
  <Composer onSend={nothing} accept="image/*" />,
  // @ts-expect-error -- there is no text
  <Composer field={false} bar="Archived" placeholder="Write" />,
  // @ts-expect-error -- there is no text
  <Composer field={false} bar="Archived" rows={2} />,
  // @ts-expect-error -- there is no text
  <Composer field={false} bar="Archived" ghostText="Go on" />,
  // @ts-expect-error -- there is no text
  <Composer field={false} bar="Archived" maxLength={9} />,
  // @ts-expect-error -- there is no text
  <Composer field={false} bar="Archived" inline />,
  // @ts-expect-error -- there is no text
  <Composer field={false} bar="Archived" sendOptions={[]} />,
  // @ts-expect-error -- the line is all that it has
  <Composer field={false} bar={null} />,
  // @ts-expect-error -- a reason needs something that is off
  <Composer onSend={nothing} reason="A file still loads." />,
  // @ts-expect-error -- a way to send must send
  <Composer onSend={nothing} sendOptions={[{ label: 'Later' }]} />,
  // @ts-expect-error -- the composer has the text
  <Composer onSend={nothing} textArea={{ value: 'a' }} />,
  // @ts-expect-error -- `label` is the name
  <Composer onSend={nothing} textArea={{ 'aria-label': 'a' }} />,
  // @ts-expect-error -- a tool without a place in the menu goes away in a narrow window
  <Composer onSend={nothing} tools={[{ id: 'a', button: 'A' }]} />,
  // @ts-expect-error -- buttons without a question
  <Composer onSend={nothing} ask={{ id: 'a', yes: 'Yes' }} />,
  // @ts-expect-error -- without a name, nobody knows that the question is a new one
  <Composer onSend={nothing} ask={{ question: 'May I?', yes: 'Yes' }} />,
  // @ts-expect-error -- the time counts, or it stands still
  <Composer onSend={nothing} live={{ state: 'Working', since: 0, time: '3m' }} />,
  // @ts-expect-error -- this number of lines has no design
  <Composer onSend={nothing} rows={9} />,
  // @ts-expect-error -- this tone does not exist
  <Composer onSend={nothing} marks={() => [{ from: 0, to: 1, tone: 'red' }]} />,
  // @ts-expect-error -- this conversation is not in the list
  <ConversationList items={items} current="c" onSelect={nothing} />,
  // @ts-expect-error -- `a` has no address, so nothing opens it
  <ConversationList items={items} />,
  // @ts-expect-error -- a menu must do something
  <ConversationList items={items} onSelect={nothing} actions={[{ value: 'delete', label: 'Delete' }]} />,
  <ConversationList
    items={items}
    onSelect={nothing}
    actions={[{ value: 'delete', label: 'Delete' }]}
    // @ts-expect-error -- this action does not exist
    onAction={(action) => action === 'rename'}
  />,
  // @ts-expect-error -- a dot needs its words, because a color alone says nothing
  <ConversationList items={[{ id: 'a', title: 'A', state: { tone: 'info' } }]} onSelect={nothing} />,
  // @ts-expect-error -- somebody wrote it
  <Message>Text</Message>,
  // @ts-expect-error -- this writer does not exist
  <Message from="robot" />,
  // @ts-expect-error -- this state does not exist
  <Message from="user" state="sent" />,
  // @ts-expect-error -- this size does not exist
  <Message from="user" size="small" />,
  // @ts-expect-error -- there are no actions to place
  <Message from="user" actionsPlace="over" />,
  // @ts-expect-error -- this place does not exist
  <Message from="user" actions="A" actionsPlace="beside" />,
  // @ts-expect-error -- the bar needs to know where the text is
  <SelectionBar actions={[]} />,
  // @ts-expect-error -- the application says if the reader is at the end
  <Conversation place="own" onToEnd={nothing} />,
  // @ts-expect-error -- the button to the end must do something
  <Conversation place="own" atEnd />,
  // @ts-expect-error -- the application scrolls, so there is nothing to control
  <Conversation place="own" atEnd onToEnd={nothing} control={control} />,
  // @ts-expect-error -- the application knows it
  <Conversation place="own" atEnd onToEnd={nothing} onAtEndChange={nothing} />,
  // @ts-expect-error -- the normal form finds the end itself
  <Conversation atEnd />,
  // @ts-expect-error -- the normal form goes to the end itself
  <Conversation onToEnd={nothing} />,
  // @ts-expect-error -- without it, nothing can come into the page
  <ConversationPages>{() => null}</ConversationPages>,
  // @ts-expect-error -- the list needs a row for each item, so the messages are a function
  <ConversationPages read={() => null}>A</ConversationPages>,
  // @ts-expect-error -- the list needs to know if the history goes on
  <ConversationPages read={() => ({ items: [] })}>{() => null}</ConversationPages>,
  // @ts-expect-error -- an item needs an id
  <ConversationPages read={() => null} live={[{ text: 'A' }]}>
    {() => null}
  </ConversationPages>,
  // @ts-expect-error -- this place does not exist
  <Conversation place="start" />,
  // @ts-expect-error -- a rail without a `Conversation` needs all three
  <MessageRail messages={[]} view={box} />,
  // @ts-expect-error -- in a `Conversation`, the rail knows it
  <MessageRail messages={[]} atEnd />,
  // @ts-expect-error -- the promise says if the message is there
  <MessageRail messages={[]} onGo={async () => 'yes'} />,
  // @ts-expect-error -- the card needs the text of each message
  <MessageRail messages={[{ id: 'a' }]} />,
  // @ts-expect-error -- the rail has its own content
  <MessageRail messages={[]}>A</MessageRail>,
  // @ts-expect-error -- the card is open now, so it cannot wait
  <MessageRail messages={[]} preview={async () => ({ reply: 'Later' })} />,
  // @ts-expect-error -- an action must do something
  <SelectionBar within={area} actions={[{ label: 'Quote' }]} />,
  // @ts-expect-error -- a number, or nothing
  <Conversation newMessages="3" />,
  // @ts-expect-error -- the application or the buttons have the opinion, not both
  <MessageActions value="good" defaultValue="bad" />,
  // @ts-expect-error -- this opinion does not exist
  <MessageActions value="great" />,
  // @ts-expect-error -- a list needs a name
  <Prompts options={[]} onSelect={nothing} />,
  // @ts-expect-error -- an idea must do something
  <Prompts title="Ideas" options={[]} />,
  // @ts-expect-error -- the title is the name
  <Prompts title="Ideas" aria-label="More" options={[]} onSelect={nothing} />,
  <Suggestions
    triggers={triggers}
    // @ts-expect-error -- this character opens no list
    onSelect={(_, char) => char === '#'}
  />,
  // @ts-expect-error -- a list needs a name
  <Suggestions triggers={[{ char: '/', options: [] }]} />,
  // @ts-expect-error -- this state does not exist
  <Thoughts steps={[{ id: 'a', title: 'A', state: 'busy' }]} />,
  // @ts-expect-error -- a step says what it does
  <Step />,
  // @ts-expect-error -- the title must not be empty
  <Step title="" />,
  // @ts-expect-error -- this state does not exist
  <Step title="Read" state="busy" />,
  // @ts-expect-error -- the step could not close
  <Step title="Read" detail="Text" open />,
  // @ts-expect-error -- the application or the step knows if it is open, not both
  <Step title="Read" detail="Text" open defaultOpen onOpenChange={nothing} />,
  // @ts-expect-error -- a step has a detail or steps, not both
  <Step title="Read" detail="Text" steps="Text" />,
  // @ts-expect-error -- the notice could not close
  <Notice open>Text</Notice>,
  // @ts-expect-error -- a notice says something
  <Notice />,
  // @ts-expect-error -- this state does not exist
  <TurnLine state="busy" />,
  // @ts-expect-error -- the line could not close
  <TurnLine detail="Text" open />,
  // @ts-expect-error -- lines are in files
  <TurnLine changes={{ added: 2 }} />,
  // @ts-expect-error -- a result has one of two colors, or a tone
  <Step title="Asked" result="March" strongResult="blue" />,
  // @ts-expect-error -- the look has the line
  <StepList joined="dashed" />,
  // @ts-expect-error -- the head stands above the bars of a scale
  <StepList head={{ text: '2 steps' }} />,
  // @ts-expect-error -- a bar needs its start
  <Step title="Read" took={200} />,
  // @ts-expect-error -- a press opens the area, or something at a different place
  <Composer onSend={nothing} live={{ state: 'Working', detail: 'Steps', onOpen: nothing }} />,
  // @ts-expect-error -- who holds it must hear a change
  <Composer onSend={nothing} live={{ state: 'Working', detail: 'Steps', open: true }} />,
  // @ts-expect-error -- this size does not exist
  <Composer onSend={nothing} size="small" />,
  // @ts-expect-error -- this form does not exist
  <FileCard name="a.txt" variant="chip" />,
  // @ts-expect-error -- this level has no design
  <Welcome title="Hello" level={5} />,
  // @ts-expect-error -- a mark is a number
  <SourceMark href="#a" />,
  // @ts-expect-error -- the look has the design
  <Message from="user" style={{ color: 'red' }} />,
  <FileCard name="a.txt" href={words} target="_blank" />,
  // @ts-expect-error -- without an address, there is nothing to open
  <FileCard name="a.txt" target="_blank" />,
  // @ts-expect-error -- the application opens it, so there is no tab
  <FileCard name="a.txt" onOpen={nothing} target="_blank" />,
  // @ts-expect-error -- a file opens here or in a new tab
  <FileCard name="a.txt" href="/a.txt" target="files" />,
];
