import type { ChangeEventHandler, ReactNode } from 'react';
import type { OpenDetails } from './popup.ts';

type Empty = 'This text must not be empty';

/** A name that a screen reader says. An empty text does not compile. */
export type Name<Text extends string> = Text extends '' ? Empty : Text;

/** A visible name, which can also have elements in it. An empty text does not compile. */
export type Title<Node extends ReactNode> = Node extends '' ? Empty : Node;

/*
 * TypeScript speaks about the last type of a union if none fits. So the last one is always the one that the application
 * controls, and the message is "Property 'onValueChange' is missing".
 */

/** The application keeps the value and gets each change, or the component keeps it. Both together do not compile. */
export type Valued<Value, Change = Value> =
  | { value?: never; defaultValue?: Value | undefined; onValueChange?: (value: Change) => void }
  | { value: Value | undefined; defaultValue?: never; onValueChange: (value: Change) => void };

/** The same for an input, which can also show a value that the user cannot change. */
export type ValuedInput<Value> =
  | { value: Value; defaultValue?: never; onValueChange?: (value: Value) => void; readOnly: true }
  | Valued<Value>;

/** The same for an element of the browser with a text. */
export type Typed<Element> =
  | { value: string | number | undefined; defaultValue?: never; readOnly: true }
  | { value?: never; defaultValue?: string | number | undefined }
  | { value: string | number | undefined; defaultValue?: never; onChange: ChangeEventHandler<Element> };

/** The same for something that is on or off. */
export type Checked =
  | {
      checked?: never;
      defaultChecked?: boolean | undefined;
      onCheckedChange?: (checked: boolean) => void;
    }
  | { checked: boolean | undefined; defaultChecked?: never; onCheckedChange: (checked: boolean) => void };

/** The same for a part that opens. Without `onOpenChange`, a part with `open` could not close. */
export type Openable =
  | { open?: never; defaultOpen?: boolean | undefined; onOpenChange?: (open: boolean) => void }
  | { open: boolean | undefined; defaultOpen?: never; onOpenChange: (open: boolean) => void };

/** The same for a part above the page. It also says why it opens or closes, and the application can refuse it. */
export type OpenablePopup =
  | {
      open?: never;
      defaultOpen?: boolean | undefined;
      /** Also says why in `details`. `details.cancel()` refuses the change. */
      onOpenChange?: (open: boolean, details: OpenDetails) => void;
    }
  | {
      open: boolean | undefined;
      defaultOpen?: never;
      onOpenChange: (open: boolean, details: OpenDetails) => void;
    };

/** A window needs something that opens it: a `trigger`, `open`, or `defaultOpen` for one time. */
export type OpenableWindow<Trigger> =
  | {
      trigger?: Trigger;
      open: boolean | undefined;
      defaultOpen?: never;
      /** Also says why in `details`. `details.cancel()` refuses the change. */
      onOpenChange: (open: boolean, details: OpenDetails) => void;
    }
  | {
      trigger: Trigger;
      open?: never;
      defaultOpen?: boolean | undefined;
      onOpenChange?: (open: boolean, details: OpenDetails) => void;
    }
  | {
      trigger?: Trigger;
      open?: never;
      defaultOpen: true;
      onOpenChange?: (open: boolean, details: OpenDetails) => void;
    };

/** Something that is off can say why. A reason without `disabled` does not compile. */
export type Off =
  | { disabled?: boolean | undefined; reason?: never }
  | {
      disabled: boolean;
      /**
       * Why it is off. In a menu, the same reason of the next items shows one time, after the last one.
       */
      reason: string | undefined;
    };

/**
 * The same rule for a part whose other properties are a union already. With `Off`, a value such as `on ? 'danger' : 'quiet'`
 * would not fit into it. `Disabled` is the type of `disabled`: without it, there is no reason.
 */
export type ReasonOf<Disabled extends boolean | undefined> = Disabled extends boolean
  ? string | undefined
  : undefined;

/** The application controls it, because nothing of the part itself opens it. */
export interface Controlled {
  open: boolean | undefined;
  defaultOpen?: never;
  /** Also says why in `details`. `details.cancel()` refuses the change. */
  onOpenChange: (open: boolean, details: OpenDetails) => void;
}

/** What it stands at: a place that the application gives, or its own trigger. Both together do not compile. */
export type Anchored<Anchor> = Controlled & {
  /** The element, the ref, the selected text (`Range`) or the rectangle that it stands at. */
  anchor: Anchor | null;
  trigger?: never;
};

/** A window always has a name: a title, or `aria-label` for a screen reader only. Both together do not compile. */
export type Named<Heading extends ReactNode, Label extends string> =
  | { title?: never; 'aria-label': Name<Label> }
  | {
      /** The name, at the top. Without a title, `aria-label` is necessary. */
      title: Title<Heading>;
      'aria-label'?: never;
    };
