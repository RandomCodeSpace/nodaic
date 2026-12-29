import { createContext, type RefObject } from 'react';
import type { GoToOptions } from './conversation.tsx';

export interface ConversationValue {
  /** Says a text one time, through the live region of the conversation. */
  announce: (text: string) => void;
  /**
   * True if the message came after the conversation started, and after all other messages. Older
   * messages that the reader loads are not new. Each message asks one time, when it appears.
   */
  isNew: (element: Element) => boolean;
}

/** What a `MessageRail` needs of its `Conversation`. */
export interface RailValue {
  /** The box that scrolls. */
  view: RefObject<HTMLElement | null>;
  list: RefObject<HTMLElement | null>;
  goTo: (target: Element | Range | null, options?: GoToOptions) => void;
  atEnd: boolean;
}

export const RailContext = createContext<RailValue | null>(null);

/** Connects a `Message` to the `Conversation` around it. */
export const ConversationContext = createContext<ConversationValue | null>(null);
