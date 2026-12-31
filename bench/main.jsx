import '@nodaic/ui/styles.css';
import '@nodaic/ui/paper.css';
import '@nodaic/chat/styles.css';
import { createRoot } from 'react-dom/client';
import { flushSync } from 'react-dom';
import { jsx, jsxs } from 'react/jsx-runtime';
import * as ui from '@nodaic/ui';
import * as chat from '@nodaic/chat';
const no = () => {};
const icon = jsx(ui.CopyIcon, {});
const opts = [
  { value: 'a', label: 'One' },
  { value: 'b', label: 'Two' },
];
const p = (n) =>
  Array.from({ length: n }, (_, i) =>
    jsx(
      'p',
      { children: 'Some words of an answer, with a second part that makes a line of normal length. ' + i },
      i,
    ),
  );
const tools = () => jsx(chat.MessageActions, { copy: 'A', onAgain: no });
window.kinds = {
  'plain button': (k) => jsx('button', { type: 'button', children: 'Save' }, k),
  Button: (k) => jsx(ui.Button, { onClick: no, children: 'Save' }, k),
  IconButton: (k) => jsx(ui.IconButton, { label: 'Copy', onClick: no, children: icon }, k),
  'IconButton + Tooltip': (k) =>
    jsx(
      ui.Tooltip,
      { text: 'Copy', children: jsx(ui.IconButton, { label: 'Copy', onClick: no, children: icon }) },
      k,
    ),
  'plain li': (k) => jsx('li', { children: jsx('button', { type: 'button', children: 'Row' }) }, k),
  Row: (k) => jsx(ui.Row, { onClick: no, children: 'Row' }, k),
  'Row full': (k) =>
    jsx(
      ui.Row,
      {
        onClick: no,
        detail: 'Detail',
        end: '3 m',
        mark: jsx(ui.Dot, { label: 'On', tone: 'info' }),
        actions: [{ label: 'Remove', icon, onClick: no }],
        children: 'Row',
      },
      k,
    ),
  Tag: (k) => jsx(ui.Tag, { children: 'New' }, k),
  Code: (k) => jsx(ui.Code, { children: 'a/b' }, k),
  TextInput: (k) => jsx(ui.Field, { label: 'Name', children: jsx(ui.TextInput, {}) }, k),
  Select: (k) =>
    jsx(ui.Field, { label: 'Size', children: jsx(ui.Select, { options: opts, defaultValue: 'a' }) }, k),
  Checkbox: (k) => jsx(ui.Checkbox, { label: 'On' }, k),
  Switch: (k) => jsx(ui.Switch, { label: 'On' }, k),
  Menu: (k) =>
    jsx(
      ui.Menu,
      {
        trigger: jsx(ui.Button, { children: 'More' }),
        children: jsx(ui.MenuItem, { onClick: no, children: 'A' }),
      },
      k,
    ),
  Tabs: (k) =>
    jsx(
      ui.Tabs,
      {
        label: 'Parts',
        options: [
          { value: 'a', label: 'A', content: 'A' },
          { value: 'b', label: 'B', content: 'B' },
        ],
      },
      k,
    ),
  'plain p x3': (k) => jsx('div', { children: p(3) }, k),
  'Prose x3': (k) => jsx(ui.Prose, { children: p(3) }, k),
  'CodeBlock 10 lines': (k) => jsx(ui.CodeBlock, { label: 'Code', code: 'const a = 1;\n'.repeat(10) }, k),
  'Message user': (k) =>
    jsx(chat.Message, { from: 'user', actions: tools(), actionsPlace: 'over', children: 'A question' }, k),
  'Message answer': (k) =>
    jsx(chat.Message, { from: 'assistant', actions: tools(), actionsPlace: 'over', children: p(3) }, k),
  Step: (k) => jsx(chat.Step, { title: 'Reads a file', state: 'done', result: '3 lines' }, k),
  TurnLine: (k) => jsx(chat.TurnLine, { time: '3 s', children: 'Worked' }, k),
  Composer: (k) => jsx(chat.Composer, { label: 'Message', onSend: no }, k),
};
const root = createRoot(document.getElementById('app'));
window.draw = (name, n) =>
  flushSync(() =>
    root.render(
      jsx('div', { children: name ? Array.from({ length: n }, (_, i) => window.kinds[name](i)) : null }),
    ),
  );

const q = new URLSearchParams(location.search);
const g = q.get('grow');
const list = (n) => Array.from({ length: n }, (_, i) => i);
if (g === 'nodaic')
  root.render(
    jsx('div', {
      style: { height: '600px', display: 'grid' },
      children: jsx(chat.Conversation, {
        label: 'Talk',
        dock: jsx(chat.Composer, { label: 'Message', onSend: no }),
        children: [
          ...list(60).map((i) =>
            jsx(
              chat.Message,
              {
                from: i % 2 ? 'assistant' : 'user',
                actions: tools(),
                actionsPlace: 'over',
                children: p(i % 2 ? 3 : 1),
              },
              i,
            ),
          ),
          jsx(
            chat.Message,
            {
              from: 'assistant',
              children: jsx('div', { 'data-grow': '', children: jsx('p', { children: '' }) }),
            },
            'last',
          ),
        ],
      }),
    }),
  );
if (g === 'plain')
  root.render(
    jsx('div', {
      id: 'plain',
      style: { height: '600px', overflow: 'auto', background: '#fff' },
      children: [
        ...list(60).map((i) => jsx('div', { children: p(i % 2 ? 3 : 1) }, i)),
        jsx('div', { 'data-grow': '', children: jsx('p', { children: '' }) }, 'last'),
      ],
    }),
  );

// ?page=scroll: a long conversation
const count = Number(q.get('n') ?? 160);
const talkWords =
  'The list keeps the place of the reader while older messages come in above, and it does not move the text. '.split(
    ' ',
  );
const talkText = (n) => Array.from({ length: n }, (_, i) => talkWords[i % talkWords.length]).join(' ');
const own = Array.from({ length: count / 2 }, (_, i) => ({ id: 'own' + i, text: 'Question ' + i }));
const all = own.flatMap(({ id, text: t }, i) => [
  jsx(
    chat.Message,
    { id, from: 'user', actions: jsx(chat.MessageActions, { copy: 'A' }), actionsPlace: 'over', children: t },
    id,
  ),
  jsx(
    chat.Message,
    {
      from: 'assistant',
      actions: jsx(chat.MessageActions, { copy: 'B' }),
      actionsPlace: 'over',
      children: Array.from({ length: 1 + ((i * 7) % 5) }, (_, k) =>
        jsx('p', { children: talkText(30 + ((i * 13 + k * 29) % 90)) }, k),
      ),
    },
    id + 'a',
  ),
]);
if (q.get('page') === 'scroll')
  root.render(
    jsx('div', {
      style: { height: '600px', display: 'grid' },
      children: jsx(chat.Conversation, {
        label: 'Talk',
        rail: jsx(chat.MessageRail, { messages: own }),
        dock: jsx(chat.Composer, { label: 'Message', onSend: no }),
        children: all,
      }),
    }),
  );

// ?mark=dots, spinner or path: one mark of running work below some messages
const mark = {
  path: () => jsx(chat.Message, { from: 'assistant', state: 'waiting' }),
  dots: () => jsx(ui.Spinner, { label: 'Writes', kind: 'dots' }),
  spinner: () => jsx(ui.Spinner, { label: 'Loads' }),
  none: () => null,
}[q.get('mark')];
if (q.get('motion')) document.documentElement.dataset.ndMotion = q.get('motion');
if (mark)
  root.render(
    jsx('div', {
      style: { height: '600px', display: 'grid' },
      children: jsxs(chat.Conversation, {
        label: 'Talk',
        children: [
          ...list(20).map((i) =>
            jsx(
              chat.Message,
              { from: i % 2 ? 'assistant' : 'user', children: 'Some words of a message ' + i },
              i,
            ),
          ),
          jsx('div', { children: mark() }, 'm'),
        ],
      }),
    }),
  );
