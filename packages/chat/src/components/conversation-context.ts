import { createContext } from 'react';

export interface ConversationValue {
  /** Says a text one time, through the live region of the conversation. */
  announce: (text: string) => void;
  /** True if the element is the newest message, and it came after the conversation started. */
  isNew: (element: Element) => boolean;
}

/** Connects a `Message` to the `Conversation` around it. */
export const ConversationContext = createContext<ConversationValue | null>(null);
