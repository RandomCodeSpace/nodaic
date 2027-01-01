'use client';

import { Component, type ReactNode } from 'react';
import { flushSync } from 'react-dom';

interface BorderProps {
  children: ReactNode;
  /** With another value, the part can have what was missing, so it draws again. */
  of: readonly unknown[];
  /** What stands in the place of the part. `again` draws the part one more time, and it is there after the call. */
  renderFault: (again: () => void) => ReactNode;
}

interface BorderState {
  of: readonly unknown[];
  failed: boolean;
}

/** Keeps a fault in one piece: of the application, or of a rule for the words. All others stay. */
export class Border extends Component<BorderProps, BorderState> {
  static getDerivedStateFromError(): Partial<BorderState> {
    return { failed: true };
  }
  static getDerivedStateFromProps({ of: now }: BorderProps, { of: last }: BorderState): BorderState | null {
    return now.every((value, at) => value === last[at]) ? null : { of: now, failed: false };
  }
  override state: BorderState = { of: this.props.of, failed: false };
  private readonly again = (): void => flushSync(() => this.setState({ failed: false }));
  override render(): ReactNode {
    return this.state.failed ? this.props.renderFault(this.again) : this.props.children;
  }
}
