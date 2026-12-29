// The compiler checks this file with `pnpm types`. Nothing runs here. It looks at all components of all packages, so a
// new component that accepts a style or a color does not compile.
import type { ReactNode } from 'react';
import type * as Chat from '../../chat/src/index.ts';
import type * as Dates from '../../dates/src/index.ts';
import type * as Graph from '../../graph/src/index.ts';
import type * as Mermaid from '../../graph/src/mermaid/index.ts';
import type * as Table from '../../table/src/index.ts';
import type { closed } from '../src/components/native-props.ts';
import type * as Ui from '../src/index.ts';

// A component is a function with a capital letter that gives something React can draw.
type Components<Package> = {
  [
    Name in keyof Package as Package[Name] extends (props: never) => ReactNode
      ? Name extends Capitalize<Name & string>
        ? Name
        : never
      : never
  ]: Package[Name] extends (props: infer Props) => ReactNode ? Props : never;
};

type All = Components<typeof Ui> &
  Components<typeof Graph> &
  Components<typeof Mermaid> &
  Components<typeof Table> &
  Components<typeof Dates> &
  Components<typeof Chat>;

/** The components that accept something that is closed. */
type Open = {
  [Name in keyof All]: [Extract<keyof All[Name], (typeof closed)[number]>] extends [never] ? never : Name;
}[keyof All];

/** A component with a property of the type `any`. TypeScript checks nothing there. */
type IsAny<Type> = 0 extends 1 & Type ? true : false;
type Loose = {
  [Name in keyof All]: true extends {
    [Property in keyof All[Name]]-?: IsAny<All[Name][Property]>;
  }[keyof All[Name]]
    ? Name
    : never;
}[keyof All];

type Nothing<Names extends never> = Names;

export type NoComponentIsOpen = Nothing<Open>;
export type NoComponentHasAny = Nothing<Loose>;

// If this list is wrong, the types above look at nothing.
type Expected =
  | 'Button'
  | 'Combobox'
  | 'Graph'
  | 'Mermaid'
  | 'DataTable'
  | 'DatePicker'
  | 'Composer'
  | 'Theme';
export type AllAreThere = Nothing<Exclude<Expected, keyof All>>;
