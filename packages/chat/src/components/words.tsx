'use client';

import { countText, createWords, findEnglish } from '@nodaic/ui/internal';

/** The texts that the components have of their own. */
export const chatEnglish = {
  ...findEnglish,
  actionsFor: (title: string): string => `Actions for ${title}`,
  addFiles: 'Add files',
  again: 'Answer again',
  /** Before the answer to a question of the assistant, for a screen reader */
  answer: 'Answer:',
  /** After the message, for a screen reader. */
  answerIs: (text: string): string => `Answer: ${text}`,
  assistantMessage: 'Message of the assistant',
  bad: 'Bad answer',
  close: 'Close',
  conversation: 'Conversation',
  conversations: 'Conversations',
  copied: 'Copied',
  copy: 'Copy',
  done: 'Done',
  /** The name of the button that is only a time: "12s, details of this turn" */
  detailsOfTurn: 'details of this turn',
  dropFiles: 'Drop the files here',
  earlierSteps: (count: number): string => `${countText(count)} earlier ${count === 1 ? 'step' : 'steps'}`,
  entryActions: 'Actions',
  failed: 'Failed',
  find: 'Find in this conversation',
  files: (count: number): string => `${countText(count)} ${count === 1 ? 'file' : 'files'}`,
  ghostText: (text: string): string => `Suggestion: ${text} Press the right arrow key to take it.`,
  good: 'Good answer',
  inNewTab: '(opens in a new tab)',
  last30Days: 'Last 30 days',
  last7Days: 'Last 7 days',
  loading: 'Loading',
  message: 'Message',
  /** The name of a message that neither the person nor the assistant wrote. */
  messageFrom: (sender: string): string => `Message from ${sender}`,
  messageActions: 'Message actions',
  messageFailed: 'This message failed.',
  moreTools: 'More tools',
  newMessages: (count: number): string => `${countText(count)} new ${count === 1 ? 'message' : 'messages'}`,
  /** The person pressed an answer before they could read the question. */
  newQuestion: 'This question is new. Press again to answer it.',
  noConversations: 'No conversations yet.',
  notShown: 'This part cannot be shown.',
  notLoaded: 'The messages could not be loaded.',
  older: 'Older',
  /** The box with the content of a question, which can scroll. */
  questionDetails: 'Details of the question',
  readMessages: (count: number): string => `${countText(count)} messages read`,
  removeFile: (name: string): string => `Remove ${name}`,
  running: 'Running',
  selectionActions: 'Actions for the selected text',
  send: 'Send',
  sendOptions: 'More ways to send',
  sending: 'Not sent yet',
  showAll: 'Show all',
  showLess: 'Show less',
  /** Shows the rest of a message that is cut after some lines. */
  showMore: 'Show more',
  source: (number: number): string => `Source ${String(number)}`,
  sources: 'Sources',
  steps: 'Steps',
  stop: 'Stop',
  stopped: 'Stopped',
  /** The person pressed the stop button. */
  stopping: 'It stops now.',
  takeGhostText: 'Take the suggestion',
  systemMessage: 'Message of the system',
  thinking: 'Thinking',
  today: 'Today',
  toNewest: 'Go to the newest message',
  tooLong: 'The message is too long.',
  tryAgain: 'Try again',
  turnActions: 'Actions for this turn',
  uploadOf: (name: string): string => `Upload of ${name}`,
  userMessage: 'Your message',
  userMessages: 'Your messages',
  waiting: 'Waiting',
  waitingForYou: 'Waits for you',
  writing: 'Writing',
  yesterday: 'Yesterday',
};

export type ChatWords = typeof chatEnglish;

/** Gives the chat components below it their texts in a different language. */
export const { Translation: ChatTranslation, useWords: useChatWords } = createWords(chatEnglish);
