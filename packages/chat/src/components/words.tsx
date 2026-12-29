'use client';

import { createWords } from '@nodaic/ui/internal';

/** The texts that the components have of their own. */
export const chatEnglish = {
  actionsFor: (title: string): string => `Actions for ${title}`,
  addFiles: 'Add files',
  again: 'Answer again',
  assistantMessage: 'Message of the assistant',
  bad: 'Bad answer',
  conversation: 'Conversation',
  conversations: 'Conversations',
  copied: 'Copied',
  copy: 'Copy',
  done: 'Done',
  dropFiles: 'Drop the files here',
  earlierSteps: (count: number): string => `${String(count)} earlier ${count === 1 ? 'step' : 'steps'}`,
  failed: 'Failed',
  files: (count: number): string => `${String(count)} ${count === 1 ? 'file' : 'files'}`,
  ghostText: (text: string): string => `Suggestion: ${text} Press the right arrow key to take it.`,
  good: 'Good answer',
  last30Days: 'Last 30 days',
  last7Days: 'Last 7 days',
  message: 'Message',
  messageActions: 'Message actions',
  messageFailed: 'This message failed.',
  moreTools: 'More tools',
  newMessages: (count: number): string => `${String(count)} new ${count === 1 ? 'message' : 'messages'}`,
  noConversations: 'No conversations yet.',
  noResult: 'No result',
  older: 'Older',
  removeFile: (name: string): string => `Remove ${name}`,
  running: 'Running',
  selectionActions: 'Actions for the selected text',
  send: 'Send',
  sendOptions: 'More ways to send',
  sending: 'Not sent yet',
  showAll: 'Show all',
  showLess: 'Show less',
  source: (number: number): string => `Source ${String(number)}`,
  sources: 'Sources',
  steps: 'Steps',
  stop: 'Stop',
  stopped: 'Stopped',
  takeGhostText: 'Take the suggestion',
  systemMessage: 'Message of the system',
  thinking: 'Thinking',
  today: 'Today',
  toNewest: 'Go to the newest message',
  tooLong: 'The message is too long.',
  tryAgain: 'Try again',
  uploadOf: (name: string): string => `Upload of ${name}`,
  userMessage: 'Your message',
  waiting: 'Waiting',
  waitingForYou: 'Waits for you',
  writing: 'Writing',
  yesterday: 'Yesterday',
};

export type ChatWords = typeof chatEnglish;

/** Gives the chat components below it their texts in a different language. */
export const { Translation: ChatTranslation, useWords: useChatWords } = createWords(chatEnglish);
