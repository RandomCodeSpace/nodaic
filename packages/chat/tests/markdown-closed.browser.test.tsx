import '../src/styles.css';
import { testClosed } from '../../ui/tests/closed.tsx';
import { Markdown } from '../src/markdown.ts';
import { answer } from './markdown-page.tsx';

testClosed({ Markdown: <Markdown text={answer} /> });
