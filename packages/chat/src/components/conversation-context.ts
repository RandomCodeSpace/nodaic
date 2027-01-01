import { createContext, type RefObject } from 'react';
import type { GoToOptions } from './go-to.ts';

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
  goTo?: (target: Element | Range | null, options?: GoToOptions) => void;
  /** Reads a message that is not in the page, and goes to it. Without a promise, it is there already. */
  find?: (id: string, options: { signal: AbortSignal }) => boolean | Promise<boolean>;
  atEnd: boolean;
  /** The text makes room for the marks in a narrow place. */
  sides?: true;
  /** The application controls the place of the reader. So it goes to each message, also to one that is in the page. */
  own?: true;
  /** The messages in the page, by their id. Without it, the id is the one of the element. */
  inPage?: () => ReadonlyMap<string, Element>;
}

export const RailContext = createContext<RailValue | null>(null);

/** Connects a `Message` to the `Conversation` around it. */
export const ConversationContext = createContext<ConversationValue | null>(null);
