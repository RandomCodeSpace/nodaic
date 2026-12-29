// What a page loads for its first line chart, for the limits in `.size-limit.json`. The other parts of ECharts stay out.
import { LineChart } from 'echarts/charts';
import { use } from 'echarts/core';

// oxlint-disable-next-line react-hooks/rules-of-hooks -- it is not the `use` of React
use([LineChart]);
export { Drawing } from '../dist/charts/engine.js';
export { Chart } from '../dist/charts/index.js';
