import '../src/styles.css';
import { vi } from 'vitest';
import { testClosed } from '../../ui/tests/closed.tsx';
import { kinds, parts, ready } from './parts.tsx';

vi.setConfig({ testTimeout: 30_000 });

testClosed({ ...parts, ...kinds }, ready);
