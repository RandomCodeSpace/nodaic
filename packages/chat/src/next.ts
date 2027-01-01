// The conversation from data. It takes the place of `Conversation`, `ConversationPages`, `Message`, `Step` and `TurnLine` of the
// main entry. Until then, both are there.
export { Conversation } from './components/talk.tsx';
export type {
  ActionPlace,
  ConversationControl,
  ConversationMemory,
  ConversationProps,
  GoToOptions,
  OpenEntries,
} from './components/talk.tsx';
export type {
  AnswerEntry,
  AnswerMark,
  AskedEntry,
  Entry,
  EntryFile,
  EntryFix,
  EntrySender,
  IncomingEntry,
  InnerEntry,
  LineEntry,
  OwnEntry,
  StepBar,
  StepEntry,
  StepState,
  TurnEntry,
  TurnPart,
  UserEntry,
} from './components/talk-entries.ts';
export { ConversationSteps, type ConversationStepsProps } from './components/talk-steps.tsx';
export type { History, HistoryReason, OlderHistory } from './components/talk-history.ts';
export type { ConversationPlace, EntryPlace } from './components/talk-place.ts';
export type { ConversationRail } from './components/talk-rail.tsx';
export type { RailMessage } from './components/message-rail.tsx';
export type { StepHead, StepScale } from './components/step-lane.tsx';
export type { Found } from './components/use-talk-marks.ts';
export { plainText } from './components/plain-text.tsx';
export type { TextBlock, TextCut, TextFormat } from './components/text-format.ts';
