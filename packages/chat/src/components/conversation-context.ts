import { createContext } from 'react';

export interface ConversationValue {
  /** Says a text one time, through the live region of the conversation. */
  announce: (text: string) => void;
  /**
   * True if the message came after the conversation started, and after all other messages. Older
   * messages that the reader loads are not new. Each message asks one time, when it appears.
   */
  isNew: (element: Element) => boolean;
}

/** Connects a `Message` to the `Conversation` around it. */
export const ConversationContext = createContext<ConversationValue | null>(null);
